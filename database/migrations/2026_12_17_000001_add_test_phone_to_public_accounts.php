<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['candidates', 'users'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->string('test_phone', 10)->nullable()->index();
            });
        }
    }

    public function down(): void
    {
        foreach (['candidates', 'users'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropIndex(['test_phone']);
                $table->dropColumn('test_phone');
            });
        }
    }
};
