<?php
namespace Tests\Feature;

use App\Services\WhatsAppOtpSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WhatsAppDevModeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class);
    }


    public function test_localhost_uses_fixed_code_without_sending_and_reports_success(): void
    {
        $this->app['env'] = 'local';
        config(['whatsapp.dev_mode'=>true, 'app.url'=>'http://localhost']);
        Http::preventStrayRequests();
        $this->mock(WhatsAppOtpSender::class)->shouldNotReceive('send');
        $this->withSession(['ready'=>true]);
        $sent = $this->postJson('/auth/otp/send', ['phone'=>'9876543299','role'=>'candidate','purpose'=>'login'])
            ->assertOk()->assertJsonPath('delivery_status','delivered')->assertSee('123456');
        $id = $sent->json('challenge_id');
        $this->withCookie(session()->getName(), session()->getId())->withCredentials();
        $this->postJson('/auth/otp/status', ['challenge_id'=>$id])->assertOk()->assertJsonPath('delivery_status','delivered');
        $this->postJson('/auth/otp/verify', ['challenge_id'=>$id,'code'=>'654321'])->assertUnprocessable();
        $verified = $this->postJson('/auth/otp/verify', ['challenge_id'=>$id,'code'=>'123456'])->assertOk()
            ->assertJsonPath('registration_url','/register/candidate')->assertJsonStructure(['verification_token']);
        $this->getJson('/auth/registration-session?role=candidate')->assertOk()->assertJsonPath('proof.phone','9876543299')->assertJsonPath('proof.verification_token',$verified->json('verification_token'));
        $this->getJson('/auth/registration-session?role=employer')->assertOk()->assertJsonPath('proof',null);
        $this->travel(121)->minutes();
        $this->getJson('/auth/registration-session?role=candidate')->assertOk()->assertJsonPath('proof',null);
        $this->assertDatabaseCount('whatsapp_messages',0);
        Http::assertNothingSent();
    }

    public function test_dev_flag_does_not_bypass_delivery_in_production(): void
    {
        $this->app['env'] = 'production';
        config(['whatsapp.dev_mode'=>true, 'app.url'=>'http://localhost']);
        $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->once()->andReturn(1);
        $this->postJson('/auth/otp/send', ['phone'=>'9876543298','role'=>'candidate','purpose'=>'registration'])
            ->assertOk()->assertJsonPath('delivery_status','accepted')->assertDontSee('123456');
    }

    public function test_dev_flag_does_not_bypass_delivery_on_remote_host(): void
    {
        $this->app['env'] = 'local';
        config(['whatsapp.dev_mode'=>true, 'app.url'=>'http://localhost']);
        $this->mock(WhatsAppOtpSender::class)->shouldReceive('send')->once()->andReturn(1);
        $this->postJson('https://example.test/auth/otp/send', ['phone'=>'9876543297','role'=>'candidate','purpose'=>'registration'])
            ->assertOk()->assertJsonPath('delivery_status','accepted');
    }
}
