<?php

use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        (new \Database\Seeders\CandidateSkillsSeeder)->run();
    }

    public function down(): void
    {
        // Preserve administrator edits and values already used in candidate profiles.
    }
};
