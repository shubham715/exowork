<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('candidates', function (Blueprint $table) {
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('google_place_id')->nullable();
            $table->string('location_source', 20)->default('manual');
            $table->index(['latitude', 'longitude'], 'candidates_coordinates_index');
        });
    }
    public function down(): void
    {
        Schema::table('candidates', function (Blueprint $table) {
            $table->dropIndex('candidates_coordinates_index');
            $table->dropColumn(['latitude', 'longitude', 'google_place_id', 'location_source']);
        });
    }
};
