<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('job_posts', function (Blueprint $table) {
            $table->boolean('night_shift')->default(false);
            $table->unsignedSmallInteger('internship_months')->nullable();
            $table->decimal('experience_years', 4, 2)->nullable();
            $table->unsignedInteger('average_incentive')->nullable();
            $table->json('requirements')->nullable();
            $table->longText('description_format')->nullable();
            $table->longText('responsibilities_format')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('job_posts', fn (Blueprint $table) => $table->dropColumn([
            'night_shift', 'internship_months', 'experience_years', 'average_incentive',
            'requirements', 'description_format', 'responsibilities_format',
        ]));
    }
};
