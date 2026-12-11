<?php
namespace Tests\Feature;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;
class IndustryCatalogueTest extends TestCase {
    use RefreshDatabase;
    public function test_catalogue_is_complete_linked_and_safe_to_repeat(): void {
        $industries=DB::table('master_options')->where('type','industry')->get();
        $this->assertGreaterThanOrEqual(50,$industries->count());
        foreach($industries as $industry) $this->assertGreaterThan(0,DB::table('industry_skills')->where('industry_option_id',$industry->id)->count());
        $target=$industries->firstWhere('name','Healthcare');
        DB::table('master_options')->where('id',$target->id)->update(['is_active'=>false,'sort_order'=>7]);
        $before=[DB::table('master_options')->count(),DB::table('industry_skills')->count()];
        $migration=require database_path('migrations/2026_12_08_000005_expand_industry_skill_catalogue.php');
        $migration->up();
        $this->assertSame($before,[DB::table('master_options')->count(),DB::table('industry_skills')->count()]);
        $this->assertDatabaseHas('master_options',['id'=>$target->id,'is_active'=>false,'sort_order'=>7]);
        $this->getJson('/api/master-data')->assertOk()->assertJsonStructure(['industries','candidate_skills'=>[['industry_ids']]]);
    }
}
