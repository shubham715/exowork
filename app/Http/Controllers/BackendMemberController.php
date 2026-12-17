<?php

namespace App\Http\Controllers;

use App\Models\Candidate;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class BackendMemberController extends Controller
{
    public const STATUSES = ['did_not_respond', 'actively_looking', 'not_looking', 'wrong_number', 'other'];

    private function admin(Request $request): void
    {
        abort_unless(DB::table('user_roles')->join('roles', 'roles.id', '=', 'user_roles.role_id')
            ->where('user_id', $request->user()->id)->whereIn('roles.key', ['admin', 'superadmin'])->exists(), 403);
    }

    private function member(Request $request, ?string $permission = null): object
    {
        $member = DB::table('backend_members')->where('user_id', $request->user()->id)->first();
        abort_unless($member && $request->user()->status === 'active', 403);
        abort_if($permission && !in_array($permission, json_decode($member->permissions, true)), 403);
        return $member;
    }

    public function identity(Request $request)
    {
        $member = $this->member($request);
        return response()->json(['name' => $request->user()->name, 'permissions' => json_decode($member->permissions), 'candidate_sources' => json_decode($member->candidate_sources)]);
    }

    public function index(Request $request)
    {
        $this->admin($request);
        $members = DB::table('backend_members as m')->join('users as u', 'u.id', '=', 'm.user_id')
            ->select('m.id', 'm.user_id', 'u.name', 'u.email', 'u.status', 'u.last_login_at', 'm.permissions', 'm.candidate_sources')->orderBy('u.name')->get();
        foreach ($members as $member) {
            $member->permissions = json_decode($member->permissions);
            $member->candidate_sources = json_decode($member->candidate_sources);
        }
        return response()->json(['members' => $members]);
    }

    public function save(Request $request, ?int $id = null)
    {
        $this->admin($request);
        $member = $id ? DB::table('backend_members')->find($id) : null;
        abort_if($id && !$member, 404);
        $request->merge(['email' => strtolower(trim((string) $request->input('email')))]);
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($member?->user_id)],
            'password' => [$id ? 'nullable' : 'required', 'string', 'min:10', 'max:128'],
            'status' => 'required|in:active,inactive',
            'permissions' => 'required|array|min:1|max:3',
            'permissions.*' => 'required|distinct|in:candidates,employers,jobs',
            'candidate_sources' => ['present', 'array', Rule::when(in_array('candidates', (array) $request->input('permissions')), 'min:1'), 'max:3'],
            'candidate_sources.*' => 'required|distinct|in:admin,public,center',
        ]);
        DB::transaction(function () use ($data, $member, $request) {
            $user = $member ? User::findOrFail($member->user_id) : new User;
            $user->name = $data['name'];
            $user->email = strtolower($data['email']);
            $user->status = $data['status'];
            if (!empty($data['password'])) $user->password = $data['password'];
            $user->save();
            DB::table('backend_members')->updateOrInsert(['user_id' => $user->id], [
                'permissions' => json_encode($data['permissions']), 'candidate_sources' => json_encode($data['candidate_sources']),
                'updated_at' => now(), ...($member ? [] : ['created_at' => now()]),
            ]);
            DB::table('audit_logs')->insert(['actor_user_id' => $request->user()->id, 'action' => 'admin.backend_member_saved', 'subject_type' => 'user', 'subject_id' => $user->id, 'changes' => json_encode(collect($data)->except('password')->all()), 'created_at' => now()]);
        });
        return $this->index($request);
    }

    private function candidates(Request $request)
    {
        $member = $this->member($request, 'candidates');
        $sources = json_decode($member->candidate_sources, true);
        return Candidate::whereNull('deleted_at')->where(function ($q) use ($sources) {
            foreach ($sources as $source) {
                $q->orWhere(function ($q) use ($source) {
                    if ($source === 'center') $q->whereNotNull('training_center_id')->orWhereNotNull('training_partner_id')->orWhereIn('registration_source', ['center', 'center_csv']);
                    else $q->whereNull('training_center_id')->whereNull('training_partner_id')->whereNotIn('registration_source', ['center', 'center_csv'])
                        ->whereIn('registration_source', $source === 'admin' ? ['admin', 'admin_csv', 'admin_import'] : ['public']);
                });
            }
        });
    }

    public function listing(Request $request, string $type)
    {
        $request->validate(['search' => 'nullable|string|max:255', 'page' => 'nullable|integer|min:1']);
        $this->member($request, $type);
        if ($type === 'candidates') {
            $request->validate(['outcome' => ['nullable', Rule::in(['uncalled', ...self::STATUSES])]]);
            $query = $this->candidates($request)->visibleInListings()->select('id', 'candidate_code', 'first_name', 'last_name', 'whatsapp', 'alternate_mobile', 'email', 'qualification', 'skills', 'state', 'district', 'training_center', 'registration_source', 'call_status');
            if ($request->input('outcome') === 'uncalled') {
                $query->whereNull('call_status');
            } elseif ($request->filled('outcome')) {
                $query->where('call_status', $request->input('outcome'));
            }
            $fields = ['first_name', 'last_name', 'candidate_code', 'whatsapp', 'alternate_mobile', 'email'];
        } else {
            $query = DB::table($type === 'jobs' ? 'job_posts' : 'employers')->whereNull('deleted_at');
            $query->select($type === 'jobs' ? ['id', 'title', 'industry', 'state', 'district', 'status', 'openings', 'description', 'skills', 'education', 'experience'] : ['id', 'name', 'legal_name', 'status', 'email', 'phone', 'address', 'industry']);
            $fields = $type === 'jobs' ? ['title', 'industry', 'district'] : ['name', 'legal_name'];
        }
        $search = $request->input('search');
        if ($request->filled('search')) $query->where(function ($q) use ($fields, $search) {
            foreach ($fields as $field) $q->orWhere($field, 'like', '%'.$search.'%');
        });
        return response()->json($query->orderByDesc('id')->paginate(25));
    }

    public function call(Request $request, string $code)
    {
        $data = $request->validate(['status' => ['required', Rule::in(self::STATUSES)], 'notes' => 'nullable|required_if:status,other|string|max:2000']);
        DB::transaction(function () use ($request, $code, $data) {
            $candidate = $this->candidates($request)->visibleInListings()->where('candidate_code', $code)->lockForUpdate()->firstOrFail();
            DB::table('candidate_call_logs')->insert(['user_id' => $request->user()->id, 'candidate_id' => $candidate->id, 'status' => $data['status'], 'notes' => $data['notes'] ?? null, 'created_at' => now()]);
            $candidate->update(['call_status' => $data['status']]);
        });
        return response()->json(['message' => __('backend.saved')]);
    }

    public function detail(Request $request, string $code)
    {
        $candidate = $this->candidates($request)->visibleInListings()->where('candidate_code', $code)->firstOrFail();
        return response()->json(['candidate' => $candidate->makeHidden(['registration_ip', 'password', 'aadhaar_number', 'import_data', 'photo_path', 'resume_path', 'certificate_path'])->toArray()]);
    }

    public function stats(Request $request)
    {
        $this->admin($request);
        $filters = $request->validate(['from' => 'nullable|date_format:Y-m-d', 'to' => ['nullable', 'date_format:Y-m-d', Rule::when($request->filled('from'), 'after_or_equal:from')], 'user_id' => 'nullable|integer|exists:users,id']);
        $query = DB::table('candidate_call_logs as l')->join('users as u', 'u.id', '=', 'l.user_id');
        if (!empty($filters['from'])) $query->where('l.created_at', '>=', \Carbon\Carbon::parse($filters['from'], 'Asia/Kolkata')->utc());
        if (!empty($filters['to'])) $query->where('l.created_at', '<', \Carbon\Carbon::parse($filters['to'], 'Asia/Kolkata')->addDay()->utc());
        if (!empty($filters['user_id'])) $query->where('l.user_id', $filters['user_id']);
        $totals = (clone $query)->selectRaw('l.user_id, u.name, COUNT(*) as calls, COUNT(DISTINCT l.candidate_id) as candidates')->groupBy('l.user_id', 'u.name')->get();
        $statuses = (clone $query)->selectRaw('l.user_id, l.status, COUNT(*) as total')->groupBy('l.user_id', 'l.status')->get();
        $history = $query->join('candidates as c', 'c.id', '=', 'l.candidate_id')->select('l.*', 'u.name', 'c.candidate_code', 'c.first_name', 'c.last_name')->orderByDesc('l.id')->paginate(25);
        return response()->json(compact('totals', 'statuses', 'history'));
    }
}
