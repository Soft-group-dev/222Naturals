<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateVendorSubAccountRequest extends FormRequest
{
    /** @return array<string, string> */
    public function rules(): array
    {
        return [
            'role_title' => 'required|string|max:255',
            'permissions' => 'present|array|list',
            'permissions.*' => 'required|string|distinct:strict',
        ];
    }

    /** @return list<string> */
    public function permissionNames(): array
    {
        return $this->validated('permissions');
    }
}
