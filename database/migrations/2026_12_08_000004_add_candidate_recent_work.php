<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::table('candidates', function (Blueprint $table) {
            $table->string('recent_company', 200)->nullable();
            $table->string('work_started_month', 7)->nullable();
        });
    }
    public function down(): void {
        Schema::table('candidates', fn (Blueprint $table) => $table->dropColumn(['recent_company', 'work_started_month']));
    }
};
