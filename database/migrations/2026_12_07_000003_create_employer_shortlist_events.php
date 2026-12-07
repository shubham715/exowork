<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\{DB, Schema};
return new class extends Migration {
    public function up(): void {
        Schema::create('employer_shortlist_events', function (Blueprint $t) {
            $t->id(); $t->foreignId('employer_id')->constrained(); $t->foreignId('job_post_id')->constrained();
            $t->foreignId('actor_user_id')->constrained('users'); $t->uuid('request_id')->unique();
            $t->date('event_date'); $t->timestamps();
        });
        Schema::create('employer_shortlist_event_recipients', function (Blueprint $t) {
            $t->id(); $t->foreignId('event_id')->constrained('employer_shortlist_events')->cascadeOnDelete();
            $t->foreignId('candidate_id')->constrained(); $t->foreignId('message_id')->nullable()->constrained('whatsapp_messages');
            $t->string('skip_reason')->nullable(); $t->timestamp('sent_at')->nullable(); $t->timestamp('delivered_at')->nullable(); $t->timestamp('read_at')->nullable(); $t->timestamps(); $t->unique(['event_id', 'candidate_id']);
        });
        $spec = \App\Services\WhatsAppTemplateCatalog::get('shortlist_event');
        DB::table('whatsapp_templates')->insertOrIgnore(['system_key'=>$spec['key'], 'name'=>$spec['name'], 'language'=>$spec['language'], 'category'=>$spec['category'], 'body'=>$spec['body'], 'review_status'=>'pending', 'meta_status'=>'NOT_SUBMITTED', 'created_at'=>now(), 'updated_at'=>now()]);
    }
    public function down(): void { Schema::dropIfExists('employer_shortlist_event_recipients'); Schema::dropIfExists('employer_shortlist_events'); }
};
