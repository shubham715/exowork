<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CandidateMasterDataSeeder;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MasterDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_options_and_state_slug_districts_come_from_database(): void
    {
        $this->seed(CandidateMasterDataSeeder::class);
        $this->getJson('/api/master-data')->assertOk()
            ->assertJsonFragment(['slug' => 'iti', 'name' => 'ITI'])
            ->assertJsonFragment(['slug' => 'rajasthan', 'name' => 'Rajasthan']);
        $this->getJson('/api/master-data/states/rajasthan/districts')->assertOk()
            ->assertJsonFragment(['slug' => 'jaipur', 'name' => 'Jaipur']);
        $this->getJson('/api/master-data/states/missing/districts')->assertNotFound();
    }

    public function test_admin_can_add_and_deactivate_a_district(): void
    {
        $this->seed(PlatformRolesSeeder::class);
        $this->seed(CandidateMasterDataSeeder::class);
        $stateId = DB::table('states')->where('slug', 'rajasthan')->value('id');
        $this->postJson('/admin-api/master-data/district', ['name' => 'Audit District', 'state_id' => $stateId])->assertUnauthorized();
        $admin = User::factory()->create();
        DB::table('user_roles')->insert(['user_id' => $admin->id, 'role_id' => DB::table('roles')->where('key', 'admin')->value('id')]);
        $response = $this->actingAs($admin)->postJson('/admin-api/master-data/district', ['name' => 'Audit District', 'state_id' => $stateId]);
        $response->assertCreated()->assertJsonPath('item.slug', 'audit-district');
        $id = $response->json('item.id');
        $this->patchJson("/admin-api/master-data/district/{$id}", ['is_active' => false])->assertOk();
        $this->getJson('/api/master-data/states/rajasthan/districts')->assertDontSee('audit-district');
    }
    public function test_candidate_skills_are_admin_managed_and_only_active_choices_are_public(): void
    {
        $this->seed(PlatformRolesSeeder::class);
        $this->postJson('/admin-api/master-data/skill', ['name'=>'Precision assembly'])->assertUnauthorized();
        $admin = User::factory()->create();
        DB::table('user_roles')->insert(['user_id'=>$admin->id,'role_id'=>DB::table('roles')->where('key','admin')->value('id')]);
        $created = $this->actingAs($admin)->postJson('/admin-api/master-data/skill', ['name'=>'Precision assembly'])->assertCreated();
        $id = $created->json('item.id');
        $this->getJson('/api/master-data')->assertJsonFragment(['id'=>$id,'type'=>'skill','slug'=>'precision-assembly','name'=>'Precision assembly']);
        [$resolved] = \App\Services\CandidateMasterData::resolve(['skill_option_ids'=>[$id],'skills'=>'Tampered text']);
        $this->assertSame('Precision assembly', $resolved['skills']);
        $this->assertArrayNotHasKey('skill_option_ids', $resolved);
        $this->patchJson("/admin-api/master-data/skill/{$id}", ['name'=>'Precision fitting','sort_order'=>5])->assertOk();
        $this->patchJson("/admin-api/master-data/skill/{$id}", ['is_active'=>false])->assertOk();
        $this->getJson('/api/master-data')->assertDontSee('precision-assembly');
        $this->expectException(\Illuminate\Validation\ValidationException::class);
        \App\Services\CandidateMasterData::resolve(['skill_option_ids'=>[$id]]);
    }

    public function test_industry_skills_bulk_editor_deduplicates_and_enforces_industry_matching(): void
    {
        $this->seed(PlatformRolesSeeder::class);
        $admin = User::factory()->create();
        DB::table('user_roles')->insert(['user_id'=>$admin->id,'role_id'=>DB::table('roles')->where('key','admin')->value('id')]);
        $industry=DB::table('master_options')->where('type','industry')->where('name','Manufacturing')->value('id');
        $retail=DB::table('master_options')->where('type','industry')->where('name','Retail')->value('id');
        $this->getJson('/admin-api/industry-skills')->assertUnauthorized();
        $this->actingAs($admin)->putJson("/admin-api/industry-skills/{$industry}",['skills'=>"Precision assembly, Quality inspection, precision assembly\nWelding"])->assertOk();
        $this->assertSame(3,DB::table('industry_skills')->where('industry_option_id',$industry)->count());
        $skill=DB::table('master_options')->where('type','skill')->where('slug','precision-assembly')->value('id');
        $public=$this->getJson('/api/master-data')->assertOk()->json('candidate_skills');
        $this->assertContains($industry,collect($public)->firstWhere('id',$skill)['industry_ids']);
        [$resolved]=\App\Services\CandidateMasterData::resolve(['skill_option_ids'=>[$skill],'industry_option_id'=>$industry]);
        $this->assertSame('Precision assembly',$resolved['skills']);
        try {
            \App\Services\CandidateMasterData::resolve(['skill_option_ids'=>[$skill],'industry_option_id'=>$retail]);
            $this->fail('Skills from a different industry were accepted.');
        } catch (\Illuminate\Validation\ValidationException $error) { $this->assertArrayHasKey('skill_option_ids',$error->errors()); }
        $this->putJson("/admin-api/industry-skills/{$industry}",['skills'=>str_repeat('a',81)])->assertUnprocessable();
        $this->putJson("/admin-api/industry-skills/{$industry}",['skills'=>''])->assertOk();
        $this->assertSame(0,DB::table('industry_skills')->where('industry_option_id',$industry)->count());
        $this->assertDatabaseHas('master_options',['id'=>$skill]);
    }

}
