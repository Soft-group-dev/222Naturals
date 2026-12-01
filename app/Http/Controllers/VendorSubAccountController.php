<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateVendorSubAccountRequest;
use App\Models\User;
use App\Models\VendorProfile;
use App\Services\VendorSubAccountService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class VendorSubAccountController extends Controller
{
    public function __construct(private VendorSubAccountService $subAccounts) {}

    public function update(UpdateVendorSubAccountRequest $request, VendorProfile $vendor, User $member): Response
    {
        $actor = $request->user();
        abort_unless($actor instanceof User, 401);

        $this->subAccounts->setPermissions($actor, $vendor, $member, $request->string('role_title')->toString(), $request->permissionNames());

        return response()->noContent();
    }

    public function destroy(Request $request, VendorProfile $vendor, User $member): Response
    {
        $actor = $request->user();
        abort_unless($actor instanceof User, 401);

        $this->subAccounts->revoke($actor, $vendor, $member);

        return response()->noContent();
    }
}
