<?php

namespace App\Http\Controllers;

use App\Models\Candidate;
use App\Services\JobLocations;
use App\Services\ScreeningQuestions;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class JobEngagementController extends Controller
{
    private const JOB_DETAILS = [
        'j.id', 'j.title', 'j.description', 'j.district', 'j.state', 'j.salary_min',
        'j.salary_max', 'j.salary_type', 'j.job_type', 'j.workplace_type', 'j.industry',
        'j.responsibilities', 'j.benefits', 'j.location', 'j.published_at', 'j.openings',
        'j.education', 'j.skills', 'j.experience', 'j.application_deadline', 'j.hiring_locations',
    ];

    private function openJobs(): Builder
    {
        return DB::table('job_posts as j')->join('employers as e', 'e.id', '=', 'j.employer_id')
            ->whereIn('j.status', ['active', 'published'])->where('e.status', 'verified')
            ->whereNull('j.deleted_at')->whereNull('e.deleted_at')
            ->where(fn ($query) => $query->whereNull('j.application_deadline')
                ->orWhere('j.application_deadline', '>=', now('Asia/Kolkata')->toDateString()));
    }

    private function profileResume(Candidate $candidate): ?string
    {
        return $candidate->resume_path && Storage::exists($candidate->resume_path)
            ? basename($candidate->resume_path)
            : null;
    }

    public function publicJob(Request $request, int $id)
    {
        $candidate = $request->user('candidate');
        $columns = $candidate ? [...self::JOB_DETAILS, 'j.screening_questions'] : self::JOB_DETAILS;
        $job = $this->openJobs()->where('j.id', $id)->first($columns);
        abort_unless($job, 404);
        $job->hiring_locations = JobLocations::additional($job);

        if ($candidate) {
            $job->screening_questions = ScreeningQuestions::normalize($job->screening_questions);
            $job->applied = DB::table('applications')->where('job_post_id', $id)
                ->where('candidate_id', $candidate->id)->exists();
        }

        return response()->json([
            'job' => $job,
            'viewer' => $candidate ? 'candidate' : ($request->user('web') ? 'other' : 'guest'),
            'profile_resume' => $candidate ? $this->profileResume($candidate) : null,
        ])->header('Cache-Control', 'no-store, private');
    }

    public function share(Request $request, int $id)
    {
        $query = $this->openJobs()->where('j.id', $id);
        if ($request->is('employer-api/*')) {
            $employer = app(EmployerWorkspaceController::class)->employer($request);
            $query->where('j.employer_id', $employer->id);
        }
        $job = $query->first(['j.title', 'j.job_type', 'j.location', 'j.district', 'j.state', 'j.description', 'j.hiring_locations']);
        abort_unless($job, 404, 'This job is no longer available to share.');

        $data = $request->validate([
            'emails' => ['required', 'array', 'list', 'min:1', 'max:3'],
            'emails.*' => ['required', 'string', 'email:rfc', 'max:254', 'distinct:ignore_case'],
        ]);
        if (config('mail.default') === 'log') {
            return response()->json(['message' => 'Email delivery is unavailable. You can still copy the job link.'], 503);
        }
        $location = implode(' · ', array_filter(array_map(
            fn (array $place) => implode(', ', array_unique(array_filter([$place['location'] ?? null, $place['district'] ?? null, $place['state'] ?? null]))),
            JobLocations::all($job),
        )));
        $url = route('jobs.public', ['id' => $id]);
        $sender = isset($employer) ? $request->user() : $request->user('candidate');
        $name = trim($sender instanceof Candidate
            ? $sender->first_name.' '.$sender->last_name
            : (string) $sender?->name);
        $intro = $name !== '' ? __('outgoing.shared', ['name' => $name]) : __('outgoing.anonymous');
        $subject = __('outgoing.subject', ['title' => str_replace(["\r", "\n"], ' ', $job->title)]);
        $details = implode(' · ', array_filter([$location, $job->job_type]));
        $body = implode("\n\n", array_filter([$intro, $job->title, $details, $job->description,
            __('outgoing.apply')."\n".$url]));

        try {
            Mail::send(['html' => 'emails.shared-job', 'raw' => $body],
                compact('intro', 'job', 'details', 'url'),
                fn ($mail) => $mail->bcc($data['emails'])->subject($subject));
        } catch (\Symfony\Component\Mailer\Exception\TransportExceptionInterface $exception) {
            report($exception);
            return response()->json(['message' => 'Email could not be sent. Please try again.'], 503);
        }

        return response()->noContent();
    }

    private function owned(Request $request, int $id): object {
        $employer = app(EmployerWorkspaceController::class)->employer($request);
        $job = DB::table('job_posts')->where('employer_id', $employer->id)->whereNull('deleted_at')->find($id);
        abort_unless($job, 404);
        return $job;
    }
    public function stats(Request $request, int $id) {
        $this->owned($request, $id);
        $data = $request->validate(['days' => ['nullable', Rule::in([7, 30, 90])]]);
        $start = now('Asia/Kolkata')->startOfDay()->subDays(($data['days'] ?? 30) - 1);
        $counts = DB::table('job_engagement_events')->where('job_post_id', $id)->where('event_date', '>=', $start->toDateString())
            ->selectRaw("event_date, SUM(CASE WHEN type = 'impression' THEN 1 ELSE 0 END) as impressions, SUM(CASE WHEN type = 'click' THEN 1 ELSE 0 END) as clicks")
            ->groupBy('event_date')->get()->keyBy('event_date');
        $days = [];
        for ($date = $start->copy(); $date->lte(now('Asia/Kolkata')); $date->addDay()) {
            $row = $counts->get($date->toDateString());
            $days[] = ['date' => $date->toDateString(), 'impressions' => (int) ($row->impressions ?? 0), 'clicks' => (int) ($row->clicks ?? 0)];
        }
        return response()->json(['days' => $days]);
    }
    public function opportunities(Request $request) {
        $candidate = $request->user('candidate');
        return response()->json(['profile_resume' => $this->profileResume($candidate), 'jobs' => $this->openJobs()
            ->selectSub(DB::table('applications')->selectRaw('COUNT(*)')->whereColumn('job_post_id', 'j.id')->where('candidate_id', $candidate->id), 'applied')
            ->orderByDesc('j.id')->addSelect([...self::JOB_DETAILS, 'j.screening_questions', 'e.name as employer_name'])->get()->map(function ($job) {
                $job->employer_initial = mb_strtoupper(grapheme_substr(trim((string) $job->employer_name), 0, 1));
                unset($job->employer_name);
                $job->hiring_locations = JobLocations::additional($job);
                $job->screening_questions = ScreeningQuestions::normalize($job->screening_questions);
                $job->applied = (bool) $job->applied;
                return $job;
            })])->header('Cache-Control', 'no-store, private');
    }
    public function applicationResume(Request $request, int $id) {
        $query = DB::table('applications as a')->join('job_posts as j', 'j.id', '=', 'a.job_post_id')->join('candidates as c', 'c.id', '=', 'a.candidate_id')->where('a.id', $id)->whereNull('j.deleted_at')->whereNull('c.deleted_at');
        if ($request->is('employer-api/*')) {
            $employer = app(EmployerWorkspaceController::class)->employer($request);
            abort_unless($employer->status === 'verified', 403);
            $query->where('j.employer_id', $employer->id)->whereExists(fn ($q) => $q->selectRaw('1')->from('interviews as i')->whereColumn('i.application_id', 'a.id'));
        } else { app(WhatsAppController::class)->admin($request); }
        $application = $query->select('a.resume_path', 'a.resume_name', 'a.candidate_id')->first();
        abort_unless($application, 404);
        if (!$application->resume_path || !Storage::exists($application->resume_path)) {
            return app(\App\Services\CandidateResume::class)->download(Candidate::findOrFail($application->candidate_id));
        }
        return Storage::download($application->resume_path, $application->resume_name ?: 'Resume', ['Cache-Control' => 'no-store, private', 'X-Content-Type-Options' => 'nosniff']);
    }
    public function apply(Request $request, int $id) {
        if (is_string($request->input('answers'))) $request->merge(['answers' => json_decode($request->input('answers'), true)]);
        $candidate = $request->user('candidate');
        $storedResume = null;
        try { return DB::transaction(function () use ($request, $id, $candidate, &$storedResume) {
            $job = $this->openJobs()->where('j.id', $id)
                ->select('j.*')->lockForUpdate()->first();
            abort_unless($job, 404, 'This job is no longer accepting applications.');
            if (DB::table('applications')->where('candidate_id', $candidate->id)->where('job_post_id', $id)->exists()) return response()->json(['applied' => true]);
            $questions = ScreeningQuestions::normalize($job->screening_questions);
            $rules = ['answers' => ['present', 'array', 'max:20'], 'resume_source' => ['sometimes', Rule::in(['profile', 'upload', 'none'])], 'resume' => ['required_if:resume_source,upload', 'file', 'mimes:pdf,doc,docx', 'max:5120']];
            foreach ($questions as $i => $q) {
                $rules["answers.$i"] = [$q['required'] ? 'required' : 'nullable', ...match ($q['type']) {
                    'yes_no' => [Rule::in(['Yes', 'No'])],
                    'number' => ['numeric', 'min:0', 'max:1000000000'],
                    default => ['string', 'max:2000'],
                }];
            }
            $data = $request->validate($rules);
            $answers = [];
            foreach ($questions as $i => $q) $answers[] = [...$q, 'answer' => $data['answers'][$i] ?? null];
            $source = $data['resume_source'] ?? 'none';
            $resumePath = null;
            if ($source === 'profile') {
                if (!$candidate->resume_path || !Storage::exists($candidate->resume_path)) throw \Illuminate\Validation\ValidationException::withMessages(['resume_source' => 'Your profile has no available resume. Upload a resume or continue with your profile.']);
                $extension = pathinfo($candidate->resume_path, PATHINFO_EXTENSION);
                $storedResume = 'application-resumes/'.\Illuminate\Support\Str::uuid().'.'.$extension;
                abort_unless(Storage::copy($candidate->resume_path, $storedResume), 500, 'Could not save your resume.');
                $resumePath = $storedResume;
            } elseif ($source === 'upload') {
                $storedResume = $request->file('resume')->store('application-resumes');
                abort_unless($storedResume, 500, 'Could not save your resume.');
                $resumePath = $storedResume;
            }
            DB::table('applications')->insert(['candidate_id' => $candidate->id, 'job_post_id' => $id, 'status' => 'interested', 'submitted_at' => now(), 'screening_answers' => json_encode($answers), 'resume_path' => $resumePath, 'resume_source' => $source, 'resume_name' => $source === 'upload' ? $request->file('resume')->getClientOriginalName() : ($resumePath ? 'Profile resume.'.$extension : null), 'created_at' => now(), 'updated_at' => now()]);
            return response()->json(['applied' => true], 201);
        }); } catch (\Throwable $e) { if ($storedResume) Storage::delete($storedResume); throw $e; }
    }
    public function record(Request $request, int $id) {
        $data = $request->validate(['event_id' => ['required', 'uuid'], 'type' => ['required', Rule::in(['impression', 'click'])]]);
        abort_unless($this->openJobs()->where('j.id', $id)->exists(), 404);
        DB::table('job_engagement_events')->insertOrIgnore(['job_post_id' => $id, 'candidate_id' => $request->user('candidate')->id, 'event_id' => $data['event_id'], 'type' => $data['type'], 'event_date' => now('Asia/Kolkata')->toDateString(), 'created_at' => now()]);
        return response()->json(['recorded' => true]);
    }
}
