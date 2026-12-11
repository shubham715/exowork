<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
return new class extends Migration {
    public function up(): void {
        DB::transaction(function () {
            DB::table('master_options')->insertOrIgnore(['type'=>'industry','slug'=>'all-industries','name'=>'All industries','sort_order'=>0,'is_active'=>true,'created_at'=>now(),'updated_at'=>now()]);
            $id=DB::table('master_options')->where('type','industry')->where('slug','all-industries')->value('id');
            foreach(DB::table('master_options')->where('type','skill')->pluck('id') as $skill) {
                DB::table('industry_skills')->insertOrIgnore(['industry_option_id'=>$id,'skill_option_id'=>$skill]);
            }
        });
    }
    public function down(): void { /* Preserve saved candidate preferences. */ }
};
