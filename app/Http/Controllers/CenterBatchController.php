<?php

namespace App\Http\Controllers;

use App\Models\Candidate;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CenterBatchController extends CenterCandidateController
{
    public function batches(Request $request)
    {
        abort_unless($request->user()->hasPermission('batches.manage'), 403);
        $center = $this->center($request);
        $batches = DB::table('training_batches')->where('training_center_id', $center->id)->orderByDesc('id')->get();
        return response()->json(['center' => $center, 'batches' => $batches->map(fn ($b) => $this->batchPayload($b))]);
    }

    private function batchPayload(object $b): array
    {
        return [
            'id' => $b->id, 'status' => $b->status, 'code' => $b->code, 'sector' => $b->sector ?? '', 'jobRole' => $b->job_role,
            'trainer' => $b->trainer ?? '', 'trainerPhone' => $b->trainer_phone ?? '',
            'startDate' => $b->starts_on ?? '', 'endDate' => $b->ends_on ?? '', 'capacity' => $b->capacity,
        ];
    }

    public function reserveCode(Request $request)
    {
        abort_unless($request->user()->hasPermission('batches.manage'), 403);
        $center = $this->center($request);
        $batches = DB::table('training_batches')->where('training_center_id', $center->id);
        $number = $batches->count() + 1;
        $reservation = Str::random(32);
        $owner = $request->user()->id . ':' . $reservation;
        // Only reserve a number. Abandoned forms never create training records.
        do {
            $code = sprintf('BATCH-%04d', $number++);
            $key = "batch-code:{$center->id}:{$code}";
        } while ((clone $batches)->where('code', $code)->exists() || !Cache::add($key, $owner, now()->addHours(2)));

        return response()->json(compact('code', 'reservation'));
    }

    public function saveBatch(Request $request, ?int $id = null)
    {
        abort_unless($request->user()->hasPermission('batches.manage'), 403);
        $center = $this->center($request);
        $existing = $id ? DB::table('training_batches')->where('training_center_id', $center->id)->where('id', $id)->first() : null;
        abort_if($id && !$existing, 404);
        $data = $request->validate([
            'code' => $existing ? ['required', 'string', 'max:80'] : ['required', 'string', 'max:80', 'regex:/^BATCH-[0-9]{4,}$/D'],
            'reservation' => $existing ? ['prohibited'] : ['required', 'string', 'size:32'],
            'sector' => ['required', 'string', 'max:255'], 'jobRole' => ['required', 'string', 'max:255'],
            'trainer' => ['required', 'string', 'max:255'], 'trainerPhone' => ['required', 'digits:10'],
            'startDate' => ['required', 'date_format:Y-m-d'], 'endDate' => ['required', 'date_format:Y-m-d', 'after_or_equal:startDate'],
            'capacity' => ['required', 'integer', 'between:1,100000'],
        ]);
        $batch = DB::transaction(function () use ($id, $center, $data, $request) {
            if ($id) {
                $stored = DB::table('training_batches')->where('training_center_id', $center->id)->where('id', $id)->lockForUpdate()->first();
                abort_unless($stored, 404);
                if ($stored->code !== $data['code']) {
                    throw ValidationException::withMessages(['code' => __('batch.fixed')]);
                }
                if (Candidate::where('training_batch_id', $id)->count() > $data['capacity']) {
                    throw ValidationException::withMessages(['capacity' => __('batch.capacity')]);
                }
            } else {
                DB::table('training_centers')->where('id', $center->id)->lockForUpdate()->first();
                $owner = Cache::get("batch-code:{$center->id}:{$data['code']}");
                if ($owner !== $request->user()->id . ':' . $data['reservation'] ||
                    DB::table('training_batches')->where('training_center_id', $center->id)->where('code', $data['code'])->exists()) {
                    throw ValidationException::withMessages(['code' => __('batch.expired')]);
                }
            }
            $record = ['training_center_id' => $center->id, 'code' => $data['code'], 'sector' => $data['sector'],
                'job_role' => $data['jobRole'], 'trainer' => $data['trainer'], 'trainer_phone' => $data['trainerPhone'],
                'starts_on' => $data['startDate'], 'ends_on' => $data['endDate'], 'capacity' => $data['capacity'], 'status' => $stored->status ?? 'active', 'updated_at' => now()];
            if ($id) {
                DB::table('training_batches')->where('id', $id)->update($record);
                Candidate::where('training_batch_id', $id)->update(['batch_end_date' => $data['endDate']]);
            } else {
                $id = DB::table('training_batches')->insertGetId($record + ['created_at' => now()]);
            }
            return $this->batchPayload((object) (['id' => $id] + $record));
        });
        return response()->json(['message' => 'Batch saved.', 'batch' => $batch], $id ? 200 : 201);
    }

    public function assign(Request $request, int $id)
    {
        abort_unless($request->user()->hasPermission('batches.manage') && $request->user()->hasPermission('candidates.update'), 403);
        $center = $this->center($request);
        $data = $request->validate(['candidates' => ['required', 'array', 'min:1', 'max:1000'], 'candidates.*' => ['required', 'string', 'distinct']]);
        DB::transaction(function () use ($request, $center, $id, $data) {
            $batch = DB::table('training_batches')->where('training_center_id', $center->id)->where('id', $id)->lockForUpdate()->first();
            abort_unless($batch && $batch->status !== 'cancelled', 404);
            $candidates = Candidate::where('training_center_id', $center->id)->whereIn('candidate_code', $data['candidates'])->orderBy('id')->lockForUpdate()->get();
            if ($candidates->count() !== count($data['candidates'])) throw ValidationException::withMessages(['candidates' => 'Select candidates belonging to your center.']);
            $additional = $candidates->where('training_batch_id', '!=', $id)->count();
            if ($batch->capacity !== null && Candidate::where('training_batch_id', $id)->count() + $additional > $batch->capacity) throw ValidationException::withMessages(['candidates' => 'The batch does not have enough available seats.']);
            foreach ($candidates as $candidate) {
                if ($candidate->training_batch_id == $id) continue;
                DB::table('candidate_batch_assignments')->insert(['candidate_id' => $candidate->id, 'training_batch_id' => $id, 'previous_batch_id' => $candidate->training_batch_id, 'assigned_by_user_id' => $request->user()->id, 'created_at' => now()]);
                $candidate->update(['training_batch_id' => $id, 'batch_code' => $batch->code, 'batch_end_date' => $batch->ends_on,
                    'training_status' => $batch->ends_on && $batch->ends_on < now()->toDateString() ? 'Completed' : 'Ongoing']);
            }
        });
        return response()->json(['message' => 'Candidates assigned.']);
    }
}
