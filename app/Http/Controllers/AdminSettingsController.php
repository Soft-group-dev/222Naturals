<?php

namespace App\Http\Controllers;

use App\Enums\MarketplaceRole;
use App\Models\CommissionRule;
use App\Models\User;
use App\Services\CommissionService;
use App\Services\MarketplaceUsers;
use App\Services\SiteSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class AdminSettingsController extends Controller
{
    public function updateSiteSettings(Request $request, SiteSettings $settings): Response
    {
        $profile = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'description' => ['present', 'nullable', 'string', 'max:500'],
            'contact_phone' => ['present', 'nullable', 'string', 'max:32', 'regex:/\A\+?[0-9][0-9 ()-]{3,31}\z/'],
            'contact_email' => ['present', 'nullable', 'email:rfc', 'max:255'],
            'support_hours' => ['present', 'nullable', 'string', 'max:100'],
            'telegram_url' => ['present', 'nullable', 'url:https', 'max:500'],
            'instagram_url' => ['present', 'nullable', 'url:https', 'max:500'],
            'youtube_url' => ['present', 'nullable', 'url:https', 'max:500'],
        ]);

        $settings->save($profile);

        return response()->noContent();
    }

    public function commissions(CommissionService $commissions): JsonResponse
    {
        return response()->json($commissions->settings());
    }

    public function saveCommission(Request $request, CommissionService $commissions): Response
    {
        $request->validate([
            'scope' => ['required', 'in:global,vendor,category'],
            'vendor_id' => ['exclude_unless:scope,vendor', 'required', 'integer', 'min:1'],
            'category' => ['exclude_unless:scope,category', 'required', 'string', 'max:40', 'regex:/\A[a-z0-9_-]+\z/'],
            'basis_points' => ['required', 'integer', 'between:0,10000'],
        ]);
        $scope = $request->string('scope')->toString();

        $commissions->save(
            $this->authenticatedUser($request), $scope,
            $scope === 'vendor' ? $request->integer('vendor_id') : null,
            $scope === 'category' ? $request->string('category')->toString() : null,
            $request->integer('basis_points'),
        );

        return response()->noContent();
    }

    public function removeCommission(Request $request, CommissionRule $rule, CommissionService $commissions): Response
    {
        $commissions->remove($this->authenticatedUser($request), $rule);

        return response()->noContent();
    }

    public function users(Request $request, MarketplaceUsers $users): JsonResponse
    {
        $request->validate(['q' => ['nullable', 'string', 'max:100']]);

        return response()->json($users->search($request->string('q')->toString()));
    }

    public function assignRoles(Request $request, User $user, MarketplaceUsers $users): Response
    {
        $request->validate([
            'roles' => ['present', 'array', 'list', 'max:3'],
            'roles.*' => ['required', 'distinct:strict', Rule::enum(MarketplaceRole::class)],
        ]);

        $users->assignRoles($this->authenticatedUser($request), $user, array_values(array_filter($request->array('roles'), 'is_string')));

        return response()->noContent();
    }

    public function blockUser(Request $request, User $user, MarketplaceUsers $users): Response
    {
        $request->validate(['blocked' => ['required', 'boolean']]);
        $users->block($this->authenticatedUser($request), $user, $request->boolean('blocked'));

        return response()->noContent();
    }
}
