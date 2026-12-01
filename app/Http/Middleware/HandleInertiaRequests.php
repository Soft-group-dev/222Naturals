<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\MarketplaceNavigation;
use App\Services\SiteSettings;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => fn () => app(SiteSettings::class)->profile()['name'],
            'siteProfile' => fn () => app(SiteSettings::class)->profile(),
            'auth' => [
                'user' => $request->user(),
            ],
            'sidebarNavigation' => fn () => ($user = $request->user()) instanceof User
                ? app(MarketplaceNavigation::class)->forUser($user) : null,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
