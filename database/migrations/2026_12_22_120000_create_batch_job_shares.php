<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('batch_job_shares', function (Blueprint $table) {
            $table->foreignId('training_batch_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('shared_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at');
            $table->primary(['training_batch_id', 'job_post_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('batch_job_shares');
    }
};
