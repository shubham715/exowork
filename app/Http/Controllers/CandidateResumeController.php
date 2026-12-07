<?php
namespace App\Http\Controllers;

use App\Services\CandidateResume;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CandidateResumeController extends Controller
{
    private function settings(Request $request): array
    {
        $settings = $request->validate([
            'summary' => ['present', 'nullable', 'string', 'max:5000'],
            'skillsText' => ['present', 'nullable', 'string', 'max:5000'],
            'template' => ['required', Rule::in(['professional', 'classic', 'compact'])],
            'accent' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'photo' => ['required', 'boolean'],
            'entries' => ['present', 'array', 'max:50'],
            'entries.*' => ['array:id,type,role,organization,location,start,end,current,details'],
            'entries.*.id' => ['sometimes', 'string', 'max:80'],
            'entries.*.type' => ['required', Rule::in(['work', 'internship', 'training'])],
            'entries.*.role' => ['nullable', 'string', 'max:255'],
            'entries.*.organization' => ['nullable', 'string', 'max:255'],
            'entries.*.location' => ['nullable', 'string', 'max:255'],
            'entries.*.start' => ['nullable', 'date_format:Y-m'],
            'entries.*.end' => ['nullable', 'date_format:Y-m'],
            'entries.*.current' => ['required', 'boolean'],
            'entries.*.details' => ['nullable', 'string', 'max:5000'],
        ]);
        foreach ($settings['entries'] as $index => $entry) {
            if (!$entry['current'] && !empty($entry['start']) && !empty($entry['end']) && $entry['end'] < $entry['start']) {
                throw \Illuminate\Validation\ValidationException::withMessages(["entries.$index.end" => 'End month must be on or after start month.']);
            }
        }
        return $settings;
    }

    public function preview(Request $request, CandidateResume $resume)
    {
        return response($resume->html($request->user('candidate'), $this->settings($request)))
            ->header('Content-Type', 'text/html; charset=UTF-8')->header('Cache-Control', 'no-store, private');
    }

    public function save(Request $request)
    {
        $request->user('candidate')->forceFill(['resume_settings' => $this->settings($request)])->save();
        return response()->json(['message' => 'Resume saved.']);
    }

    public function download(Request $request, CandidateResume $resume)
    {
        $candidate = $request->user('candidate');
        $candidate->forceFill(['resume_settings' => $this->settings($request)])->save();
        return $resume->download($candidate);
    }
}
