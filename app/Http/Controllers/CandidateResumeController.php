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
            'objective' => ['nullable', 'string', 'max:350'],
            'fatherName' => ['nullable', 'string', 'max:120'],
            'showBirthDate' => ['boolean'],
            'crop' => ['array:zoom,x,y'],
            'crop.zoom' => ['required_with:crop', 'integer', 'between:100,300'],
            'crop.x' => ['required_with:crop', 'integer', 'between:0,100'],
            'crop.y' => ['required_with:crop', 'integer', 'between:0,100'],
            'skillsText' => ['present', 'nullable', 'string', 'max:5000'],
            'template' => ['required', Rule::in(['professional', 'classic', 'compact'])],
            'accent' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'photo' => ['required', 'boolean'],
            'entries' => ['present', 'array', 'max:50'],
            'entries.*' => ['array:id,type,role,organization,location,start,end,current,details'],
            'entries.*.id' => ['sometimes', 'string', 'max:80'],
            'entries.*.type' => ['required', Rule::in(['work', 'internship', 'training', 'course'])],
            'entries.*.role' => ['nullable', 'string', 'max:255'],
            'entries.*.organization' => ['nullable', 'string', 'max:255'],
            'entries.*.location' => ['nullable', 'string', 'max:255'],
            'entries.*.start' => ['nullable', 'date_format:Y-m'],
            'entries.*.end' => ['nullable', 'date_format:Y-m'],
            'entries.*.current' => ['required', 'boolean'],
            'entries.*.details' => ['nullable', 'string', 'max:5000'],
        ], [], [
            'objective' => __('resume.objective'),
            'fatherName' => __('resume.father'),
            'showBirthDate' => __('resume.birth'),
            'crop' => __('resume.crop'),
            'crop.zoom' => __('resume.zoom'),
            'crop.x' => __('resume.x'),
            'crop.y' => __('resume.y'),
        ]);
        foreach ($settings['entries'] as $index => $entry) {
            if (!$entry['current'] && !empty($entry['start']) && !empty($entry['end']) && $entry['end'] < $entry['start']) {
                throw \Illuminate\Validation\ValidationException::withMessages(["entries.$index.end" => __('resume.end_month')]);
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
        return response()->json(['message' => __('resume.saved')]);
    }

    public function download(Request $request, CandidateResume $resume)
    {
        $candidate = $request->user('candidate');
        $candidate->forceFill(['resume_settings' => $this->settings($request)])->save();
        return $resume->download($candidate);
    }
}
