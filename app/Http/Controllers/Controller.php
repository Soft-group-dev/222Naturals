<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;

abstract class Controller
{
    protected function authenticatedUser(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);

        return $user;
    }

    /** @return list<UploadedFile> */
    protected function uploadedDocuments(Request $request): array
    {
        return array_values(Arr::wrap($request->file('files')));
    }
}
