<?php

namespace App\Services;

use Closure;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class MarketplaceDocuments
{
    /**
     * @template T
     *
     * @param  list<UploadedFile>  $files
     * @param  Closure(list<array{name: string, path: string}>): T  $save
     * @return T
     */
    public function store(array $files, string $directory, Closure $save, string $field = 'files'): mixed
    {
        $documents = [];

        try {
            foreach ($files as $file) {
                $path = $file->store('marketplace/'.$directory, 'local');

                if ($path === false) {
                    throw ValidationException::withMessages([$field => 'Faylni saqlab bo‘lmadi.']);
                }

                $documents[] = ['path' => $path, 'name' => basename(str_replace('\\', '/', $file->getClientOriginalName()))];
            }

            return $save($documents);
        } catch (Throwable $error) {
            Storage::disk('local')->delete(array_column($documents, 'path'));

            throw $error;
        }
    }

    /** @return list<array{index: int, name: string}> */
    public function names(mixed $documents): array
    {
        $names = [];
        foreach (is_array($documents) ? $documents : [] as $index => $file) {
            if (is_int($index) && is_array($file) && is_string($file['name'] ?? null) && is_string($file['path'] ?? null)) {
                $names[] = ['index' => $index, 'name' => $file['name']];
            }
        }

        return $names;
    }

    public function download(mixed $documents, int $index, string $directory): StreamedResponse
    {
        $file = is_array($documents) ? ($documents[$index] ?? null) : null;
        $path = is_array($file) ? ($file['path'] ?? null) : null;
        $name = is_array($file) ? ($file['name'] ?? null) : null;

        abort_unless(is_string($path) && is_string($name) && str_starts_with($path, 'marketplace/'.$directory.'/')
            && ! str_contains($path, '..') && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->download($path, $name, ['Cache-Control' => 'private, no-store']);
    }
}
