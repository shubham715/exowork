<?php
namespace App\Services;

use App\Models\Candidate;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Support\Facades\Storage;

class CandidateResume
{
    public function settings(Candidate $candidate): array
    {
        $entries = [];
        if (filled($candidate->experience_details) || filled($candidate->recent_company) || filled($candidate->work_started_month)) {
            $entries[] = ['type' => 'work', 'organization' => $candidate->recent_company, 'start' => $candidate->work_started_month, 'details' => $candidate->experience_details];
        }
        if (filled($candidate->training_course) || filled($candidate->training_center) || filled($candidate->training_partner)) {
            $entries[] = ['type' => 'training', 'role' => $candidate->training_course,
                'organization' => implode(' | ', array_unique(array_filter([$candidate->training_center, $candidate->training_partner]))),
                'end' => $candidate->batch_end_date?->format('Y-m'), 'details' => $candidate->training_status];
        }
        return $candidate->resume_settings ?? ['summary' => '', 'skillsText' => $candidate->skills ?? '',
            'template' => 'professional', 'accent' => '#233c50', 'photo' => (bool) $candidate->photo_consent, 'entries' => $entries];
    }

    public function html(Candidate $candidate, ?array $settings = null, bool $forPdf = false): string
    {
        $settings ??= $this->settings($candidate);
        $photo = null;
        if (($settings['photo'] ?? false) && $candidate->photo_consent && $candidate->photo_path) {
            foreach (['local', 'public'] as $disk) {
                if (Storage::disk($disk)->exists($candidate->photo_path)) {
                    $mime = Storage::disk($disk)->mimeType($candidate->photo_path);
                    if (in_array($mime, ['image/jpeg', 'image/png', 'image/gif'], true)
                        && (!$forPdf || $this->canRenderPdfPhoto($mime))) {
                        $photo = 'data:'.$mime.';base64,'.base64_encode(Storage::disk($disk)->get($candidate->photo_path));
                    }
                    break;
                }
            }
        }
        return view('resumes.generated', compact('candidate', 'settings', 'photo'))->render();
    }

    private function canRenderPdfPhoto(string $mime): bool
    {
        // Dompdf embeds JPEG directly and uses GD for PNG and GIF.
        return $mime === 'image/jpeg' || (
            function_exists('imagecreatefrompng') && function_exists('imagepng')
            && ($mime !== 'image/gif' || function_exists('imagecreatefromgif'))
        );
    }

    public function download(Candidate $candidate)
    {
        $options = new Options();
        $options->set('isRemoteEnabled', false);
        $options->set('isPhpEnabled', false);
        $options->set('isJavascriptEnabled', false);
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('chroot', resource_path('views/resumes'));
        $options->set('fontCache', storage_path('framework/cache'));
        $pdf = new Dompdf($options);
        $pdf->loadHtml($this->html($candidate, forPdf: true), 'UTF-8');
        $pdf->setPaper('A4');
        $pdf->render();
        return response($pdf->output())->withHeaders([
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="candidate-'.(int) $candidate->id.'-resume.pdf"',
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
