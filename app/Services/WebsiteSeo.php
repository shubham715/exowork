<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use RuntimeException;

class WebsiteSeo
{
    public const CRAWLER_FILES = ['robots.txt', 'llms.txt'];

    public const DEFAULT_FAVICON = 'exologov.png';

    public function settings(): array
    {
        $path = storage_path('app/website-seo.json');

        return is_file($path) ? json_decode(File::get($path), true, flags: JSON_THROW_ON_ERROR) : [];
    }

    public function saveSettings(array $settings): void
    {
        $this->write(storage_path('app/website-seo.json'), json_encode($settings, JSON_THROW_ON_ERROR));
    }

    public function crawlerFile(string $name): ?string
    {
        $path = public_path($name);

        return is_file($path) ? File::get($path) : null;
    }

    public function saveCrawlerFile(string $name, string $contents): void
    {
        $this->write(public_path($name), $contents, 0644);
    }

    private function write(string $path, string $contents, ?int $mode = null): void
    {
        if (! is_writable(dirname($path))) {
            throw new RuntimeException('The website settings directory is not writable.');
        }

        $temporary = tempnam(dirname($path), '.website-seo-');
        if ($temporary === false) {
            throw new RuntimeException('Could not create a temporary website settings file.');
        }

        try {
            if (file_put_contents($temporary, $contents) !== strlen($contents)
                || ($mode !== null && ! chmod($temporary, $mode))
                || ! rename($temporary, $path)) {
                throw new RuntimeException('Could not replace the website settings file.');
            }
        } finally {
            if (is_file($temporary)) {
                unlink($temporary);
            }
        }
    }
}
