<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ProfilePhoto
{
    public function thumbnail(UploadedFile $file): string
    {
        $info = @getimagesize($file->getRealPath());
        if (! $info || $info[0] * $info[1] > 24000000) {
            throw ValidationException::withMessages(['photo' => 'Choose a photo smaller than 24 megapixels.']);
        }
        $source = @imagecreatefromstring(file_get_contents($file->getRealPath()));
        if (! $source) throw ValidationException::withMessages(['photo' => 'This photo could not be read. Choose a JPG, PNG or WebP image.']);
        try {
            $orientation = function_exists('exif_read_data') ? ((@exif_read_data($file->getRealPath()))['Orientation'] ?? 1) : 1;
            $angle = match ((int) $orientation) {3 => 180, 5, 6 => -90, 7, 8 => 90, default => 0};
            if ($angle) {
                $rotated = imagerotate($source, $angle, 0);
                imagedestroy($source);
                $source = $rotated;
            }
            if (in_array((int) $orientation, [2, 5, 7])) imageflip($source, IMG_FLIP_HORIZONTAL);
            if ((int) $orientation === 4) imageflip($source, IMG_FLIP_VERTICAL);
            $width = imagesx($source); $height = imagesy($source); $side = min($width, $height);
            $target = imagecreatetruecolor(320, 320);
            try {
                imagefill($target, 0, 0, imagecolorallocate($target, 255, 255, 255));
                imagecopyresampled($target, $source, 0, 0, (int) (($width - $side) / 2), (int) (($height - $side) / 2), 320, 320, $side, $side);
                ob_start();
                imagejpeg($target, null, 85);
                return ob_get_clean();
            } finally {imagedestroy($target);}
        } finally {imagedestroy($source);}
    }

    public function store(string $bytes, string $path): string
    {
        if (! Storage::put($path, $bytes)) throw new \RuntimeException('Profile photo could not be saved.');
        return $path;
    }
}
