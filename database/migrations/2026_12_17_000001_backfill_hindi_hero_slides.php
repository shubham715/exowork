<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $firstSubtitle = 'EXOWORK connects candidates, employers and training partners — helping people move from preparation and opportunity to joining, retention and long-term career growth.<br><br>We don’t just help people to get jobs.<br>';
        $translations = [
            'From Opportunity to Long-Term Employment.' => [
                [$firstSubtitle.'<strong>We help them build sustainable employment.</strong>', $firstSubtitle.'<strong>We help them build sustainable <strong>employment</strong>'],
                'अवसर से स्थायी रोज़गार तक',
                'EXOWORK उम्मीदवारों, नियोक्ताओं और प्रशिक्षण भागीदारों को जोड़ता है। हम तैयारी और नौकरी की तलाश से लेकर काम शुरू करने, उसमें बने रहने और आगे बढ़ने तक साथ देते हैं।<br><br><strong>हम स्थायी रोज़गार बनाने में आपकी मदद करते हैं।</strong>',
            ],
            'Train with Purpose. Place with Confidence. Grow with Exowork.' => [
                ['Exowork connects training institutions with employers, supporting candidate matching, interviews, placements, and retention to turn skills into careers.'],
                'बेहतर प्रशिक्षण, भरोसेमंद प्लेसमेंट',
                'EXOWORK प्रशिक्षण संस्थानों को नियोक्ताओं से जोड़ता है। सही उम्मीदवार ढूँढ़ने, इंटरव्यू, प्लेसमेंट और नौकरी में बने रहने तक सहयोग मिलता है, ताकि कौशल करियर में बदले।',
            ],
            'Your skills. Your next opportunity.' => [
                ['Connect with employers who value your skills and take the next step towards <strong>sustainable employment.</strong>'],
                'आपका कौशल, आपका अगला अवसर',
                'अपने कौशल को महत्व देने वाले नियोक्ताओं से जुड़ें और <strong>स्थायी रोज़गार</strong> की ओर अगला कदम बढ़ाएँ।',
            ],
            'Build a stronger workforce together.' => [
                ['Bringing candidates, employers and training partners together — with support from <em>training to long-term career growth.</em>'],
                'मिलकर बेहतर टीमें बनाएँ',
                'उम्मीदवारों, नियोक्ताओं और प्रशिक्षण भागीदारों को एक साथ लाएँ। <em>प्रशिक्षण से लेकर करियर में आगे बढ़ने तक</em> सहयोग पाएँ।',
            ],
        ];

        foreach (DB::table('hero_slides')->whereIn('title', array_keys($translations))->get() as $slide) {
            if (!isset($translations[$slide->title])) {
                continue;
            }

            [$sourceSubtitles, $title, $subtitle] = $translations[$slide->title];
            if (!in_array($slide->subtitle, $sourceSubtitles, true)) {
                continue;
            }

            foreach (['title_hi' => $title, 'subtitle_hi' => $subtitle] as $column => $value) {
                DB::table('hero_slides')->where('id', $slide->id)
                    ->where('title', $slide->title)->where('subtitle', $slide->subtitle)
                    ->where(fn ($query) => $query->whereNull($column)->orWhereRaw("TRIM({$column}) = ?", ['']))
                    ->update([$column => $value]);
            }
        }
    }

    public function down(): void
    {
        // Preserve translations, which administrators can edit after the backfill.
    }
};
