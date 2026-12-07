<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\{DB,Schema};
return new class extends Migration {
 public function up(): void {
  Schema::table('employer_shortlist_events',function(Blueprint $t){$t->timestamp('scheduled_at')->nullable();$t->string('mode',30)->nullable();$t->string('location')->nullable();});
  Schema::table('employer_shortlist_event_recipients',function(Blueprint $t){$t->foreignId('interview_id')->nullable()->unique()->constrained();});
  Schema::table('interviews',function(Blueprint $t){$t->timestamp('attendance_responded_at')->nullable();$t->string('attendance_source',20)->nullable();});
  $s=\App\Services\WhatsAppTemplateCatalog::get('interview_invitation');
  DB::table('whatsapp_templates')->insertOrIgnore(['system_key'=>$s['key'],'name'=>$s['name'],'body'=>$s['body'],'category'=>$s['category'],'language'=>$s['language'],'review_status'=>'pending','meta_status'=>'NOT_SUBMITTED','created_at'=>now(),'updated_at'=>now()]);
 }
 public function down(): void {
  Schema::table('employer_shortlist_event_recipients',fn(Blueprint $t)=>$t->dropConstrainedForeignId('interview_id'));
  Schema::table('employer_shortlist_events',fn(Blueprint $t)=>$t->dropColumn(['scheduled_at','mode','location']));
  Schema::table('interviews',fn(Blueprint $t)=>$t->dropColumn(['attendance_responded_at','attendance_source']));
 }
};
