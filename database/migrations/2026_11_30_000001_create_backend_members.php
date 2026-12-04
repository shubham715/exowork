<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('backend_members', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $t->json('permissions');
            $t->json('candidate_sources');
            $t->timestamps();
        });
        Schema::table('candidates', function (Blueprint $t) {
            $t->string('call_status', 40)->nullable()->index();
        });
        Schema::create('candidate_call_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->restrictOnDelete();
            $t->foreignId('candidate_id')->constrained()->restrictOnDelete();
            $t->string('status', 40);
            $t->text('notes')->nullable();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['user_id', 'created_at']);
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('candidate_call_logs');
        Schema::table('candidates', fn (Blueprint $t) => $t->dropColumn('call_status'));
        Schema::dropIfExists('backend_members');
    }
};
