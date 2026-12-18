<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{ trim($candidate->first_name.' '.$candidate->last_name) }} - Resume</title>
<style>{!! file_get_contents(resource_path('views/resumes/document.css')) !!}
.cv-paper .cv-header { border-color: {{ $settings['accent'] }}; }
.cv-paper .cv-job-title, .cv-paper .cv-section h2 { color: {{ $settings['accent'] }}; }
</style>
</head>
<body>
@php
    $text = fn ($value) => is_array($value) ? implode(', ', array_filter($value, 'is_scalar')) : trim((string) $value);
    $skills = array_values(array_filter(array_map('trim', preg_split('/[,;\n]+/', $settings['skillsText'] ?? ''))));
    $location = implode(', ', array_unique(array_filter([$candidate->location_consent ? $candidate->current_location : null, $candidate->district, $candidate->state])));
    $entries = array_filter($settings['entries'] ?? [], fn ($entry) => collect($entry)->only(['role', 'organization', 'location', 'start', 'end', 'details'])->filter(fn ($value) => filled($value))->isNotEmpty());
    $date = fn ($value) => $value ? \Carbon\Carbon::createFromFormat('!Y-m', $value)->format('M Y') : '';
    // Keep the document language stable across candidate and employer downloads.
    $labelFor = fn ($key) => __('resume.'.$key, [], 'en');
    $personal = array_filter([
        $labelFor('father') => $settings['fatherName'] ?? null,
        $labelFor('birth') => ($settings['showBirthDate'] ?? false) ? $candidate->date_of_birth?->format('d M Y') : null,
    ], fn ($value) => filled($value));
@endphp
<article class="cv-paper cv-{{ $settings['template'] }}">
<header class="cv-header">
@if($photo)<img class="cv-portrait" src="{{ $photo }}" alt="Profile">@endif
<div class="cv-identity"><h1>{{ trim($candidate->first_name.' '.$candidate->last_name) }}</h1>
@php($trainingLinked = $candidate->isTrainingLinked())
@php($headline = $trainingLinked ? $candidate->training_course : null)
@if($headline)<p class="cv-job-title">{{ $headline }}</p>@endif
<div class="cv-contact">@if($location)<div>{{ $location }}</div>@endif
@foreach(array_filter([$candidate->whatsapp, $candidate->email]) as $contact)<span>{{ $contact }}</span>@endforeach</div>
</div></header>
@if(filled($settings['objective'] ?? ''))<section class="cv-section"><h2>{{ $labelFor('objective') }}</h2><p>{{ $settings['objective'] }}</p></section>@endif
@if(filled($settings['summary'] ?? ''))<section class="cv-section"><h2>{{ $labelFor('summary') }}</h2><p>{{ $settings['summary'] }}</p></section>@endif
@if($skills)<section class="cv-section"><h2>Skills</h2><p>{{ implode(' · ', $skills) }}</p></section>@endif
@foreach(['work' => 'Work experience', 'internship' => 'Internships', 'education' => 'Education', 'training' => 'Training'] as $type => $heading)

@if($type === 'education')
@if($candidate->qualification)<section class="cv-section"><h2>Education</h2><div class="cv-entry">@php($education = $candidate->education_details ?? [])
<h3>{{ $education['course'] ?? $candidate->qualification }}@if(!empty($education['specialization'])) — {{ $education['specialization'] }}@endif</h3>
@php($educationMeta = array_filter([$education['institution'] ?? null, !empty($education['course']) ? $candidate->qualification : null, $education['board'] ?? null, $education['stream'] ?? null, $education['medium'] ?? null, !empty($education['completionYear']) ? trim(($education['completionMonth'] ?? '').' '.$education['completionYear']) : null]))
@if($educationMeta)<p>{{ implode(' · ', $educationMeta) }}</p>@endif
</div></section>@endif
@else
@php($items = array_filter($entries, fn ($entry) => $type === 'training' ? ($entry['type'] === 'course' || ($trainingLinked && $entry['type'] === 'training')) : $entry['type'] === $type))
@if($items)<section class="cv-section"><h2>{{ $heading }}</h2>
@foreach($items as $entry)<div class="cv-entry">
<div class="cv-entry-heading">
@if(!empty($entry['start']) || !empty($entry['end']) || !empty($entry['current']))<span>{{ implode(' - ', array_filter([$date($entry['start'] ?? null), !empty($entry['current']) ? 'Present' : $date($entry['end'] ?? null)])) }}</span>@endif
<h3>{{ ($entry['role'] ?? '') ?: (($entry['organization'] ?? '') ?: $heading) }}@php($context = array_filter([!empty($entry['role']) ? ($entry['organization'] ?? '') : '', $entry['location'] ?? '']))
@if($context)<span class="cv-institution"> · {{ implode(', ', $context) }}</span>@endif</h3></div>
@if(filled($entry['details'] ?? ''))<ul class="cv-responsibilities">@foreach(preg_split('/\r?\n/', $entry['details']) as $line)@php($line = trim(preg_replace('/^\s*[-*•]\s*/u', '', $line)))@if($line !== '')<li>{{ $line }}</li>@endif @endforeach</ul>@endif
</div>@endforeach</section>@endif
@endif
@endforeach
@if(filled($text($candidate->languages)))<section class="cv-section"><h2>{{ $labelFor('languages') }}</h2><p>{{ $text($candidate->languages) }}</p></section>@endif
@if($personal)<section class="cv-section"><h2>{{ $labelFor('personal') }}</h2><p>@foreach($personal as $label => $content)@if(!$loop->first) · @endif<strong>{{ $label }}:</strong> {{ $content }}@endforeach</p></section>@endif
</article>
@if($footer)<footer class="cv-footer">{{ $footer }}</footer>@endif
</body></html>
