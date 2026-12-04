<?php
namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class HomepageDiscoveryTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_upload_multiple_standalone_logos_and_remove_them(): void {
        Storage::fake('local');
        $this->postJson('/admin-api/company-logos',[])->assertUnauthorized();
        $this->actingAs(User::factory()->create())->postJson('/admin-api/company-logos',[])->assertForbidden();
        $this->seed(PlatformRolesSeeder::class);
        $admin=User::factory()->create();
        DB::table('user_roles')->insert(['user_id'=>$admin->id,'role_id'=>DB::table('roles')->where('key','admin')->value('id')]);
        $this->actingAs($admin);
        $this->postJson('/admin-api/company-logos',[])->assertUnprocessable();
        $this->post('/admin-api/company-logos',['images'=>[UploadedFile::fake()->image('first.png'), UploadedFile::fake()->image('second.jpg')]])->assertCreated()->assertJsonPath('count',2);
        $this->getJson('/public-api/company-logos')->assertJsonCount(2,'logos')->assertJsonMissingPath('logos.0.image_path')->assertJsonMissingPath('logos.0.sort_order');
        $original=DB::table('company_logos')->get();
        $this->post('/admin-api/company-logos',['images'=>[UploadedFile::fake()->image('third.png')]])->assertCreated()->assertJsonPath('count',1)->assertJsonCount(1,'logos');
        $this->getJson('/public-api/company-logos')->assertJsonCount(3,'logos');
        foreach ($original as $saved) {
            $this->assertDatabaseHas('company_logos',['id'=>$saved->id,'image_path'=>$saved->image_path]);
            Storage::disk('local')->assertExists($saved->image_path);
        }
        $logo=DB::table('company_logos')->first();
        $this->get('/public-api/company-logos/'.$logo->id.'/image')->assertOk();
        Storage::disk('local')->assertExists($logo->image_path);
        $this->deleteJson('/admin-api/company-logos/'.$logo->id)->assertOk();
        Storage::disk('local')->assertMissing($logo->image_path);
        $this->getJson('/public-api/company-logos')->assertJsonCount(2,'logos');
        $this->post('/admin-api/company-logos',['images'=>[UploadedFile::fake()->image('valid.png'),UploadedFile::fake()->create('invalid.txt')]],['Accept'=>'application/json'])->assertUnprocessable();
        $this->assertDatabaseCount('company_logos',2);
    }

    public function test_public_search_filters_and_excludes_unpublished_expired_and_deleted_jobs(): void {
        $employer=DB::table('employers')->insertGetId(['code'=>'SEARCH','name'=>'Search Company','legal_name'=>'Search Company Ltd','status'=>'verified']);
        $base=['employer_id'=>$employer,'title'=>'Sales Assistant','status'=>'active','state'=>'Rajasthan','district'=>'Jaipur','location'=>'Sitapura','skills'=>'Customer service','experience'=>'Fresher','job_type'=>'Part-Time','workplace_type'=>'Remote','application_deadline'=>now()->addMonth()->toDateString()];
        DB::table('job_posts')->insert($base);
        foreach ([['status'=>'draft'],['status'=>'paused'],['application_deadline'=>now()->subDay()->toDateString()],['deleted_at'=>now()]] as $override) DB::table('job_posts')->insert(array_merge($base,$override));
        DB::table('job_posts')->insert(array_merge($base,['title'=>'Warehouse Manager','experience'=>'3 years','district'=>'Delhi','job_type'=>'Full-Time','workplace_type'=>'On-site']));
        $this->getJson('/public-api/jobs?q=Sales&location=Jaipur&experience=fresher')->assertOk()->assertJsonPath('total',1)->assertJsonPath('data.0.title','Sales Assistant')->assertJsonMissingPath('data.0.skills');
        $this->getJson('/public-api/jobs?experience=experienced')->assertJsonPath('total',1)->assertJsonPath('data.0.title','Warehouse Manager');
        $this->getJson('/public-api/jobs?workplace=remote')->assertOk()->assertJsonPath('total',1);
        $this->getJson('/public-api/jobs?job_type=Part-Time')->assertOk()->assertJsonPath('total',1);
        $this->getJson('/public-api/jobs?job_type=Internship')->assertOk()->assertJsonPath('total',0);
        $this->getJson('/public-api/jobs?q=NoSuchRole')->assertJsonPath('total',0);
        $this->getJson('/public-api/jobs?experience=invalid')->assertUnprocessable();
        DB::table('employers')->where('id',$employer)->update(['status'=>'inactive']);
        $this->getJson('/public-api/jobs')->assertJsonPath('total',0);
    }
}
