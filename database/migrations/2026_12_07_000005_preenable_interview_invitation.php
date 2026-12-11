<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
 public function up(): void {
  $spec=\App\Services\WhatsAppTemplateCatalog::get('interview_invitation');
  // Explicitly authorized pre-enablement for the submitted EXOWORK Gupshup template.
  // Provider approval remains a separate mandatory gate.
  DB::table('whatsapp_templates')->where('system_key','interview_invitation')->where('name',$spec['name'])->where('body',$spec['body'])
   ->where('account_id','bcd032f4-5e7b-4929-9945-9f731b7a3af0')->where('meta_id','3fbb507e-36e5-40bd-8604-fe0ea32c3c21')
   ->update(['review_status'=>'approved','updated_at'=>now()]);
 }
 public function down(): void {}
};
