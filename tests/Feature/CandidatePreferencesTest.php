<?php
namespace Tests\Feature;
use App\Models\Candidate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;
class CandidatePreferencesTest extends TestCase
{
    use RefreshDatabase;
    private function candidate(string $phone = '9876543222'): Candidate
    {
        return Candidate::forceCreate(['profile_status'=>'active','first_name'=>'Asha','last_name'=>'Rao','whatsapp'=>$phone,'password'=>'test-password','gender'=>'Female','age'=>24,'qualification'=>'ITI','state'=>'Maharashtra','district'=>'Pune','current_location'=>'Pune','permanent_location'=>'Pune','preferred_locations'=>['Pune'],'relocation_preference'=>'No','skills'=>'Machine operation','experience_type'=>'Fresher','expected_monthly_salary'=>15000,'availability'=>'Yes','preferred_industry'=>'Manufacturing','languages'=>['Hindi'],'training_status'=>'Not enrolled','whatsapp_consent'=>true,'terms_accepted_at'=>now(),'privacy_accepted_at'=>now()]);
    }


    public function test_preferences_are_authenticated_validated_scoped_and_recorded(): void
    {
        $payload=['kind'=>'preferences','call_consent'=>true,'sms_consent'=>false,'whatsapp_consent'=>false,'email_consent'=>true];
        $this->postJson('/candidate-api/employment/respond',$payload)->assertUnauthorized();
        $candidate=$this->candidate();$other=$this->candidate('9876543223');
        $this->actingAs($candidate,'candidate')->postJson('/candidate-api/employment/respond',array_merge($payload,['call_consent'=>'invalid']))->assertUnprocessable();
        $this->postJson('/candidate-api/employment/respond',$payload)->assertOk();
        $this->assertDatabaseHas('candidates',['id'=>$candidate->id,'call_consent'=>true,'whatsapp_consent'=>false,'email_consent'=>true]);
        $this->assertDatabaseHas('candidates',['id'=>$other->id,'whatsapp_consent'=>true]);
        $this->assertDatabaseHas('candidate_consents',['candidate_id'=>$candidate->id,'purpose'=>'whatsapp','granted'=>false,'source'=>'candidate_preferences']);
        $count=DB::table('candidate_consents')->count();
        $this->postJson('/candidate-api/employment/respond',$payload)->assertOk();
        $this->assertDatabaseCount('candidate_consents',$count);
        $this->getJson('/candidate-api/employment')->assertOk()->assertJsonPath('candidate.whatsapp_consent',false);
        $candidate->update(['profile_status'=>'inactive']);
        $this->postJson('/candidate-api/employment/respond',$payload)->assertForbidden();
    }
    public function test_interest_is_independent_of_channel_preferences(): void
    {
        $candidate=$this->candidate();
        $this->actingAs($candidate,'candidate')->postJson('/candidate-api/employment/respond',['kind'=>'interest','status'=>'not_interested'])->assertOk();
        $this->assertDatabaseHas('candidates',['id'=>$candidate->id,'job_interest_status'=>'not_interested','whatsapp_consent'=>true]);
    }

    public function test_candidate_sees_only_their_employer_shortlists_and_scheduled_interview_details(): void
    {
        $candidate = $this->candidate();
        $other = $this->candidate('9876543223');
        $employer = DB::table('employers')->insertGetId(['name'=>'Verified company','code'=>'SHORTLIST','status'=>'verified']);
        $job = DB::table('job_posts')->insertGetId(['employer_id'=>$employer,'title'=>'Machine operator','status'=>'active','district'=>'Pune','state'=>'Maharashtra','salary_min'=>15000]);
        DB::table('job_candidate_profiles')->insert(['job_post_id'=>$job,'candidate_id'=>$candidate->id,'shortlisted_at'=>now()]);
        $this->actingAs($other,'candidate')->getJson('/candidate-api/employment')->assertOk()->assertJsonCount(0,'shortlists');
        $this->actingAs($candidate,'candidate')->getJson('/candidate-api/employment')->assertOk()->assertJsonCount(1,'shortlists')->assertJsonCount(0,'applications')->assertJsonPath('shortlists.0.title','Machine operator');
        $this->assertDatabaseCount('applications',0);
        DB::table('job_candidate_skips')->insert(['job_post_id'=>$job,'candidate_id'=>$candidate->id,'created_at'=>now()]);
        $this->getJson('/candidate-api/employment')->assertJsonCount(0,'shortlists');
        DB::table('job_candidate_skips')->delete();
        $application = DB::table('applications')->insertGetId(['candidate_id'=>$candidate->id,'job_post_id'=>$job,'status'=>'shortlisted']);
        DB::table('interviews')->insert(['application_id'=>$application,'scheduled_at'=>'2026-12-15 06:00:00','status'=>'scheduled','location'=>'Pune office','mode'=>'On-site']);
        $this->getJson('/candidate-api/employment')->assertOk()->assertJsonCount(0,'shortlists')->assertJsonCount(1,'applications')->assertJsonPath('applications.0.job_post_id',$job)->assertJsonPath('interviews.0.location','Pune office')->assertJsonPath('interviews.0.employer_name','Verified company')->assertJsonPath('interviews.0.scheduled_at','2026-12-15T06:00:00+00:00');
        $this->actingAs($other,'candidate')->getJson('/candidate-api/employment')->assertJsonCount(0,'interviews')->assertJsonCount(0,'applications');
    }
}
