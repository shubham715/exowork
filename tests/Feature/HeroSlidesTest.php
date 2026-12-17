<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class HeroSlidesTest extends TestCase
{
    use RefreshDatabase;

    public function test_slides_are_seeded_and_writes_require_permission(): void
    {
        $slides = $this->getJson('/public-api/hero-slides')->assertOk()->assertJsonCount(3, 'slides')->json('slides');
        foreach ($slides as $slide) {
            $this->assertNotEmpty($slide['title_hi']);
            $this->assertNotEmpty($slide['subtitle_hi']);
        }
        $this->postJson('/admin-api/hero-slides', [])->assertUnauthorized();
        $this->actingAs(User::factory()->create())->postJson('/admin-api/hero-slides', [])->assertForbidden();
    }

    public function test_backfill_translates_the_live_training_banner_and_preserves_editor_copy(): void
    {
        $id = DB::table('hero_slides')->insertGetId([
            'title' => 'Train with Purpose. Place with Confidence. Grow with Exowork.',
            'subtitle' => 'Exowork connects training institutions with employers, supporting candidate matching, interviews, placements, and retention to turn skills into careers.',
            'title_hi' => 'संपादक का शीर्षक',
            'image_path' => '/example.png',
        ]);

        $migration = require database_path('migrations/2026_12_17_000001_backfill_hindi_hero_slides.php');
        $migration->up();
        $migration->up();

        $slide = DB::table('hero_slides')->find($id);
        $this->assertSame('संपादक का शीर्षक', $slide->title_hi);
        $this->assertStringContainsString('प्रशिक्षण संस्थानों', $slide->subtitle_hi);
        $this->assertSame('/example.png', $slide->image_path);
    }

    public function test_admin_can_create_format_upload_edit_and_delete_more_than_three_slides(): void
    {
        Storage::fake('local');
        $this->seed(PlatformRolesSeeder::class);
        $admin = User::factory()->create();
        DB::table('user_roles')->insert(['user_id' => $admin->id, 'role_id' => DB::table('roles')->where('key', 'admin')->value('id')]);
        $this->actingAs($admin);
        $data = [
            'title' => 'Fourth slide',
            'subtitle' => '<strong onclick="alert(1)">Bold</strong> <em>Italic</em><img src=x onerror=alert(1)>',
            'title_hi' => 'चौथी स्लाइड',
            'subtitle_hi' => '<strong onclick="alert(1)">हिन्दी टेक्स्ट</strong>',
            'sort_order' => 0,
        ];
        $id = $this->postJson('/admin-api/hero-slides', $data)->assertCreated()->json('id');
        $this->assertDatabaseHas('hero_slides', ['id' => $id, 'subtitle' => '<strong>Bold</strong> <em>Italic</em>']);
        $this->getJson('/public-api/hero-slides')->assertJsonCount(4, 'slides')->assertJsonFragment([
            'id' => $id,
            'title_hi' => 'चौथी स्लाइड',
            'subtitle_hi' => '<strong>हिन्दी टेक्स्ट</strong>',
        ]);
        $this->post('/admin-api/hero-slides/'.$id, ['title' => 'Updated slide', 'subtitle' => '<i>Updated</i>', 'sort_order' => 10, 'image' => UploadedFile::fake()->image('hero.png')])->assertOk();
        $this->assertDatabaseHas('hero_slides', ['id' => $id, 'title_hi' => 'चौथी स्लाइड']);
        $path = DB::table('hero_slides')->where('id', $id)->value('image_path');
        Storage::disk('local')->assertExists($path);
        $this->get('/public-api/hero-slides/'.$id.'/image')->assertOk();
        $this->deleteJson('/admin-api/hero-slides/'.$id)->assertOk();
        $this->assertDatabaseMissing('hero_slides', ['id' => $id]);
        Storage::disk('local')->assertMissing($path);
    }
}
