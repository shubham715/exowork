<?php

namespace Tests\Feature;

use App\Models\Candidate;
use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BackendMemberTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $this->seed(PlatformRolesSeeder::class);
        $user = User::factory()->create(['status' => 'active']);
        DB::table('user_roles')->insert(['user_id' => $user->id, 'role_id' => DB::table('roles')->where('key', 'admin')->value('id')]);
        return $user;
    }

    private function member(array $sources = ['public']): User
    {
        $user = User::factory()->create(['status' => 'active']);
        DB::table('backend_members')->insert(['user_id' => $user->id, 'permissions' => json_encode(['candidates']), 'candidate_sources' => json_encode($sources)]);
        return $user;
    }

    private function candidate(string $source): Candidate
    {
        return Candidate::forceCreate(['candidate_code' => 'TEST-'.$source, 'registration_source' => $source, 'first_name' => 'Asha', 'last_name' => 'Sharma', 'whatsapp' => (string) random_int(7000000000, 9999999999), 'gender' => 'Female', 'age' => 24, 'qualification' => '12th pass', 'state' => 'Rajasthan', 'district' => 'Jaipur', 'current_location' => 'Jaipur', 'permanent_location' => 'Jaipur', 'preferred_locations' => [], 'relocation_preference' => '', 'skills' => '', 'experience_type' => '', 'expected_monthly_salary' => null, 'availability' => 'Yes', 'preferred_industry' => '', 'languages' => [], 'training_status' => '']);
    }

    public function test_admin_can_create_edit_disable_and_reset_member_credentials(): void
    {
        $this->actingAs($this->admin());
        $data = ['name' => 'Caller', 'email' => 'caller@example.com', 'password' => 'password1234', 'status' => 'active', 'permissions' => ['candidates'], 'candidate_sources' => ['public']];
        $id = $this->postJson('/admin-api/backend-members', $data)->assertOk()->json('members.0.id');
        $this->postJson('/auth/logout');
        $this->postJson('/auth/login', ['role' => 'backend', 'identifier' => $data['email'], 'password' => $data['password']])->assertOk()->assertJsonPath('destination', '/backend/workspace');
        $this->getJson('/admin-api/backend-members')->assertForbidden();
        $this->postJson('/auth/logout');
        $this->actingAs($this->admin());
        $this->putJson('/admin-api/backend-members/'.$id, [...$data, 'status' => 'inactive', 'password' => 'changed12345'])->assertOk();
        $this->postJson('/auth/logout');
        $this->postJson('/auth/login', ['role' => 'backend', 'identifier' => $data['email'], 'password' => 'changed12345'])->assertUnprocessable();
    }

    public function test_sources_and_permissions_are_enforced_for_listings_and_call_updates(): void
    {
        $public = $this->candidate('public');
        $admin = $this->candidate('admin_import');
        $this->candidate('center_csv');
        $member = $this->member();
        $this->actingAs($member)->getJson('/backend-api/candidates')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.candidate_code', $public->candidate_code);
        $this->getJson('/backend-api/jobs')->assertForbidden();
        $this->getJson('/backend-api/employers')->assertForbidden();
        $this->getJson('/backend-api/candidates/'.$public->candidate_code)->assertOk()->assertJsonPath('candidate.first_name', 'Asha')->assertJsonMissingPath('candidate.password');
        $this->getJson('/backend-api/candidates/'.$admin->candidate_code)->assertNotFound();
        $this->getJson('/admin-api/candidates')->assertForbidden();
        $this->postJson('/backend-api/candidates/'.$admin->candidate_code.'/calls', ['status' => 'actively_looking'])->assertNotFound();
        $this->postJson('/backend-api/candidates/'.$public->candidate_code.'/calls', ['status' => 'other'])->assertUnprocessable();
        foreach (['admin' => 'admin_import', 'center' => 'center_csv'] as $scope => $source) {
            DB::table('backend_members')->where('user_id', $member->id)->update(['candidate_sources' => json_encode([$scope])]);
            $this->getJson('/backend-api/candidates')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.registration_source', $source);
        }
        $member->status = 'inactive'; $member->save();
        $this->getJson('/backend-api/candidates')->assertForbidden();
    }

    public function test_jobs_only_member_needs_no_candidate_sources(): void
    {
        $this->actingAs($this->admin());
        $data = ['name' => 'Jobs', 'email' => 'jobs@example.com', 'password' => 'password1234',
            'status' => 'active', 'permissions' => ['jobs'], 'candidate_sources' => []];
        $this->postJson('/admin-api/backend-members', [...$data, 'permissions' => ['candidates']])
            ->assertUnprocessable()->assertJsonValidationErrors('candidate_sources');
        $id = $this->postJson('/admin-api/backend-members', $data)->assertOk()->json('members.0.user_id');
        $this->actingAs(User::findOrFail($id))->getJson('/backend-api/candidates')->assertForbidden();
        $this->getJson('/backend-api/jobs')->assertOk();
    }

    public function test_call_queue_filters_and_alternate_phone_search(): void
    {
        $candidate = $this->candidate('public');
        $candidate->update(['alternate_mobile' => '9000000012', 'email' => 'lead@example.com']);
        $this->actingAs($this->member());
        $this->getJson('/backend-api/candidates?search=9000000012&outcome=uncalled')->assertOk()
            ->assertJsonPath('data.0.alternate_mobile', '9000000012')->assertJsonPath('data.0.email', 'lead@example.com');
        $this->postJson('/backend-api/candidates/'.$candidate->candidate_code.'/calls', ['status' => 'wrong_number'])->assertOk();
        $this->getJson('/backend-api/candidates?outcome=uncalled')->assertJsonPath('total', 0);
        $this->getJson('/backend-api/candidates?outcome=wrong_number')->assertJsonPath('total', 1);
        $this->getJson('/backend-api/candidates?outcome=invalid')->assertUnprocessable();
    }

    public function test_call_history_counts_attempts_and_hides_not_looking_candidates(): void
    {
        $admin = $this->admin();
        $member = $this->member();
        $candidate = $this->candidate('public');
        $this->actingAs($member);
        foreach (['did_not_respond', 'actively_looking', 'not_looking'] as $status) {
            $this->postJson('/backend-api/candidates/'.$candidate->candidate_code.'/calls', ['status' => $status])->assertOk();
        }
        $this->getJson('/backend-api/candidates')->assertJsonPath('total', 0);
        $this->postJson('/backend-api/candidates/'.$candidate->candidate_code.'/calls', ['status' => 'other', 'notes' => 'Late update'])->assertNotFound();
        $this->assertSame(0, Candidate::visibleInListings()->count());
        $this->assertDatabaseCount('candidate_call_logs', 3);
        $this->actingAs($admin)->getJson('/admin-api/candidates')->assertOk()->assertJsonPath('total', 0);
        $this->getJson('/admin-api/backend-members/stats')->assertOk()->assertJsonPath('totals.0.calls', 3)->assertJsonPath('totals.0.candidates', 1)->assertJsonPath('history.total', 3);
        $this->getJson('/admin-api/backend-members/stats?from=2099-01-01')->assertOk()->assertJsonCount(0, 'totals');
    }
}
