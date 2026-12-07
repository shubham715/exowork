<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::transaction(function () {
            // Clear the old namespace first to avoid unique collisions with existing numeric codes.
            DB::table('employers')->orderBy('id')->chunkById(500, function ($employers) {
                foreach ($employers as $employer) {
                    DB::table('employers')->where('id', $employer->id)->update([
                        'code' => 'migrating-'. $employer->id,
                    ]);
                }
            });
            DB::table('employers')->orderBy('id')->chunkById(500, function ($employers) {
                foreach ($employers as $employer) {
                    DB::table('employers')->where('id', $employer->id)->update([
                        'code' => 'EXO-EMP-'.str_pad((string) $employer->id, 6, '0', STR_PAD_LEFT),
                    ]);
                }
            });
        });
    }

    public function down(): void
    {
        // Numeric identifiers remain stable when rolling back.
    }
};
