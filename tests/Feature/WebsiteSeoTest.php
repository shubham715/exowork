<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\PlatformRolesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Tests\TestCase;

class WebsiteSeoTest extends TestCase
{
    use RefreshDatabase;

    private string $directory;

    protected function setUp(): void
    {
        parent::setUp();

        $this->directory = storage_path('framework/testing/seo-'.Str::uuid());
        File::ensureDirectoryExists($this->directory.'/public');
        File::ensureDirectoryExists($this->directory.'/app');
        $this->app->usePublicPath($this->directory.'/public');
        $this->app->useStoragePath($this->directory);
        $this->withoutVite();
    }

    protected function tearDown(): void
    {
        if (isset($this->directory)) {
            File::deleteDirectory($this->directory);
        }

        parent::tearDown();
    }

    public function test_authorized_editor_publishes_metadata_css_and_snippets_to_public_pages(): void
    {
        $this->get('/')->assertOk()->assertSee('exologov.png');
        $this->signInAsEditor();
        $settings = [
            'title' => 'Careers & training',
            'description' => 'Discover "new" opportunities.',
            'keywords' => 'careers, training',
            'head' => '<script data-test="head"></script>',
            'body_start' => '<noscript data-test="body"></noscript>',
            'footer' => '<script data-test="footer"></script>',
            'css' => 'header { color: navy; }'."\n",
            'reset_favicon' => '0',
            'favicon' => UploadedFile::fake()->image('favicon.png', 48, 48),
        ];
        $this->post('/admin-api/website-seo', $settings, ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('settings.has_custom_favicon', true)
            ->assertJsonMissingPath('settings.favicon_data');
        $this->getJson('/admin-api/website-seo')->assertJsonPath('settings.description', $settings['description']);

        foreach (['/', '/jobs', '/jobs/123', '/how-it-works'] as $path) {
            $this->get($path)->assertOk()
                ->assertSee('data-website-title', false)
                ->assertSee('Careers &amp; training</title>', false)
                ->assertSee('name="description" content="Discover &quot;new&quot; opportunities."', false)
                ->assertSee('name="keywords" content="careers, training"', false)
                ->assertSeeInOrder(['website-custom.css', $settings['head'], '</head>', '<body>',
                    $settings['body_start'], '<div id="root">', $settings['footer'], '</body>'], false)
                ->assertSee('website-favicon.png?v=');
        }
        foreach (['/admin/seo', '/login', '/candidate/profile'] as $path) {
            $this->get($path)->assertOk()
                ->assertDontSee('data-website-title')
                ->assertDontSee('website-custom.css')
                ->assertDontSee($settings['head'], false)
                ->assertDontSee($settings['body_start'], false)
                ->assertDontSee($settings['footer'], false);
        }
        $this->get('/website-custom.css')->assertHeader('Content-Type', 'text/css; charset=UTF-8')
            ->assertContent($settings['css']);
        $this->get('/website-favicon.png')->assertOk()->assertHeader('Content-Type', 'image/png');

        unset($settings['favicon']);
        $this->postJson('/admin-api/website-seo', $settings)->assertOk()
            ->assertJsonPath('settings.has_custom_favicon', true);
        $this->postJson('/admin-api/website-seo', [...$settings, 'reset_favicon' => true])
            ->assertOk()->assertJsonPath('settings.has_custom_favicon', false);
        $this->get('/website-favicon.png')->assertNotFound();
    }

    public function test_crawler_files_are_edited_independently_and_preserve_whitespace(): void
    {
        $this->get('/llms.txt')->assertNotFound();
        $this->getJson('/admin-api/website-seo')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['status' => 'active']));
        $this->getJson('/admin-api/website-seo')->assertForbidden();
        $this->postJson('/admin-api/website-seo')->assertForbidden();
        $this->putJson('/admin-api/website-seo/llms.txt', ['contents' => '# Site'])->assertForbidden();

        $this->signInAsEditor();
        $original = "User-agent: *\nDisallow:\n";
        File::put(public_path('robots.txt'), $original);
        $files = $this->getJson('/admin-api/website-seo')->assertOk()->json('files');
        $this->assertSame($original, $files['robots.txt']);

        $llms = "# Careers\n\n    Indented text\n";
        $this->putJson('/admin-api/website-seo/llms.txt', ['contents' => $llms])->assertOk();
        $this->assertSame($llms, File::get(public_path('llms.txt')));
        $this->get('/llms.txt')->assertHeader('Content-Type', 'text/plain; charset=UTF-8')->assertContent($llms);
        $this->get('/robots.txt')->assertContent($original);

        $robots = "User-agent: *\nDisallow: /private\n";
        $this->putJson('/admin-api/website-seo/robots.txt', ['contents' => $robots])->assertOk();
        $this->get('/robots.txt')->assertOk()->assertContent($robots);
        $this->putJson('/admin-api/website-seo/robotsXtxt', ['contents' => 'ignored'])->assertMethodNotAllowed();
        $this->assertFileDoesNotExist(public_path('robotsXtxt'));
        $this->assertFileDoesNotExist(storage_path('app/website-seo.json'));
    }

    private function signInAsEditor(): void
    {
        $this->seed(PlatformRolesSeeder::class);
        $user = User::factory()->create(['status' => 'active']);
        DB::table('user_roles')->insert([
            'user_id' => $user->id,
            'role_id' => DB::table('roles')->where('key', 'superadmin')->value('id'),
        ]);
        $this->actingAs($user);
    }
}
