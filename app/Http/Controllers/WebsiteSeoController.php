<?php

namespace App\Http\Controllers;

use App\Services\WebsiteSeo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Throwable;

class WebsiteSeoController extends Controller
{
    private const TEXT_LIMITS = [
        'title' => 200,
        'description' => 500,
        'keywords' => 500,
        'head' => 20000,
        'body_start' => 20000,
        'footer' => 20000,
        'css' => 50000,
    ];

    public function __construct(private WebsiteSeo $seo) {}

    public static function canManage(Request $request): bool
    {
        // Publishing scripts on the site requires the platform's highest administrative privilege.
        $user = $request->user('web');

        return $user?->status === 'active' && $user->hasPermission('permissions.manage');
    }

    public function index(Request $request): JsonResponse
    {
        abort_unless(self::canManage($request), 403, __('website_seo.forbidden'));
        $files = [];
        foreach (WebsiteSeo::CRAWLER_FILES as $name) {
            $files[$name] = $this->seo->crawlerFile($name) ?? '';
        }

        return response()->json(['settings' => $this->editorSettings($this->seo->settings()), 'files' => $files])
            ->header('Cache-Control', 'no-store, private');
    }

    public function save(Request $request): JsonResponse
    {
        abort_unless(self::canManage($request), 403, __('website_seo.forbidden'));
        $rules = [];
        foreach (self::TEXT_LIMITS as $field => $limit) {
            $rules[$field] = ['present', 'nullable', 'string', 'max:'.$limit];
        }
        $data = $request->validate($rules + [
            'favicon' => ['nullable', 'file', 'image', 'mimes:png', 'dimensions:ratio=1/1', 'max:128'],
            'reset_favicon' => ['required', 'boolean'],
        ], ['favicon.dimensions' => __('website_seo.square_favicon')], __('website_seo.attributes'));

        $settings = Arr::only($data, array_keys(self::TEXT_LIMITS));
        foreach (['title', 'description', 'keywords'] as $key) {
            $settings[$key] = trim($settings[$key] ?? '');
        }
        $settings['favicon_data'] = match (true) {
            $request->hasFile('favicon') => base64_encode($request->file('favicon')->get()),
            $request->boolean('reset_favicon') => null,
            default => $this->seo->settings()['favicon_data'] ?? null,
        };

        return $this->persist(fn () => $this->seo->saveSettings($settings), ['settings' => $this->editorSettings($settings)]);
    }

    public function saveCrawler(Request $request, string $name): JsonResponse
    {
        abort_unless(self::canManage($request), 403, __('website_seo.forbidden'));
        $data = $request->validate(['contents' => ['present', 'nullable', 'string', 'max:100000']], [], __('website_seo.attributes'));
        $contents = $data['contents'] ?? '';

        return $this->persist(fn () => $this->seo->saveCrawlerFile($name, $contents), ['contents' => $contents]);
    }

    public function crawler(string $name): Response
    {
        $contents = $this->seo->crawlerFile($name);
        abort_if($contents === null, 404);

        return $this->publicFile($contents, 'text/plain; charset=UTF-8');
    }

    public function css(): Response
    {
        return $this->publicFile($this->seo->settings()['css'] ?? '', 'text/css; charset=UTF-8');
    }

    public function favicon(): Response
    {
        $image = $this->seo->settings()['favicon_data'] ?? null;
        abort_unless($image, 404);

        return $this->publicFile(base64_decode($image), 'image/png');
    }

    private function editorSettings(array $settings): array
    {
        return Arr::only($settings, array_keys(self::TEXT_LIMITS)) + [
            'has_custom_favicon' => ! empty($settings['favicon_data']),
            'favicon_url' => empty($settings['favicon_data'])
                ? asset(WebsiteSeo::DEFAULT_FAVICON)
                : route('website-seo.favicon', ['v' => sha1($settings['favicon_data'])]),
        ];
    }

    private function persist(callable $write, array $result): JsonResponse
    {
        try {
            $write();
        } catch (Throwable $error) {
            report($error);

            return response()->json(['message' => __('website_seo.write_failed')], 500);
        }

        return response()->json($result)->header('Cache-Control', 'no-store, private');
    }

    private function publicFile(string $contents, string $type): Response
    {
        return response($contents)->withHeaders([
            'Content-Type' => $type,
            'Cache-Control' => 'public, no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
