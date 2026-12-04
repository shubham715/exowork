<?php
namespace Tests\Feature;
use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;
class AdminDashboardTest extends TestCase
{
    use RefreshDatabase;
    public function test_dashboard_uses_database_counts_and_requires_admin_access(): void
    {
        $this->seed(PlatformRolesSeeder::class);
        $user = User::factory()->create();
        $this->actingAs($user)->getJson('/admin-api/dashboard')->assertForbidden();
        DB::table('user_roles')->insert(['user_id'=>$user->id,'role_id'=>DB::table('roles')->where('key','admin')->value('id')]);
        $this->actingAs($user->fresh())->getJson('/admin-api/dashboard')->assertOk()->assertJsonPath('summary.centers',0)->assertJsonPath('summary.joined',0)->assertJsonCount(0,'batches');
        DB::table('training_centers')->insert(['state'=>'Rajasthan','district'=>'Jaipur','name'=>'Pending center','code'=>'PENDING-1','status'=>'pending','created_at'=>now(),'updated_at'=>now()]);
        DB::table('training_centers')->insert(['state'=>'Rajasthan','district'=>'Jaipur','name'=>'Legacy center','code'=>'LEGACY-1','status'=>'active','created_at'=>now(),'updated_at'=>now()]);
        DB::table('training_centers')->insert(['state'=>'Rajasthan','district'=>'Jaipur','name'=>'Deleted center','code'=>'DELETED-1','status'=>'pending','deleted_at'=>now(),'created_at'=>now(),'updated_at'=>now()]);
        $this->getJson('/admin-api/dashboard?days=7')->assertOk()->assertJsonPath('summary.centers',2)->assertJsonPath('summary.pending_centers',2)->assertHeader('Cache-Control','no-store, private');
        $this->getJson('/admin-api/dashboard?days=8')->assertUnprocessable();
    }
}
