<?php
namespace Tests\Feature;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
class RegistrationThrottleTest extends TestCase {
    use RefreshDatabase;
    public function test_progress_requests_do_not_use_the_submission_allowance(): void {
        for($i=0;$i<15;$i++) $this->getJson('/auth/candidate-progress')->assertUnauthorized();
        $this->postJson('/api/candidates',[])->assertUnprocessable();
    }
    public function test_submission_limit_remains_enforced_independently(): void {
        for($i=0;$i<10;$i++) $this->postJson('/api/candidates',[])->assertUnprocessable();
        $this->postJson('/api/candidates',[])->assertStatus(429)->assertHeader('Retry-After');
        $this->getJson('/auth/candidate-progress')->assertUnauthorized();
    }
}
