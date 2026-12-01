<?php

namespace App\Providers;

use App\Enums\MarketplacePermission;
use App\Models\User;
use App\Services\MarketplaceAuthorization;
use App\Services\SiteSettings;
use Carbon\CarbonImmutable;
use Illuminate\Auth\EloquentUserProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Hashing\Hasher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->scoped(SiteSettings::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(MarketplaceAuthorization $authorization): void
    {
        $this->configureDefaults();
        $this->configureRateLimiting();

        Auth::provider('marketplace-users', fn () => (new EloquentUserProvider(
            app(Hasher::class), Config::string('auth.providers.users.model'),
        ))->withQuery(fn (Builder $query) => $query->whereNull('blocked_at')));

        Gate::before(fn (User $user): ?bool => $user->blocked_at === null ? null : false);

        foreach (MarketplacePermission::cases() as $permission) {
            Gate::define(
                $permission->value,
                fn (User $user, mixed $vendor = null): bool => $authorization->allows($user, $permission, $vendor),
            );
        }
    }

    private function configureRateLimiting(): void
    {
        RateLimiter::for('site-ip', function (Request $request): array {
            $ip = $request->ip();
            $limits = [
                Limit::perSecond(Config::integer('http_rate_limits.ip_burst_per_ten_seconds'), 10)->by('burst:'.$ip),
                Limit::perMinute(Config::integer('http_rate_limits.ip_per_minute'))->by('all:'.$ip),
            ];

            if (! $request->isMethodSafe()) {
                $limits[] = Limit::perMinute(Config::integer('http_rate_limits.ip_writes_per_minute'))->by('write:'.$ip);
            }

            return $limits;
        });
        RateLimiter::for('catalog', fn (Request $request) => Limit::perMinute(Config::integer('http_rate_limits.catalog_per_minute'))->by($request->ip()));

        foreach (['marketplace-api' => 'marketplace_api', 'admin-api' => 'admin_api'] as $name => $policy) {
            RateLimiter::for($name, function (Request $request) use ($policy): array {
                $client = $request->user()
                    ? 'user:'.$request->user()->getAuthIdentifier()
                    : 'ip:'.$request->ip();
                $limits = [
                    Limit::perMinute(Config::integer("http_rate_limits.$policy.per_minute"))->by('all:'.$client),
                ];

                if (! $request->isMethodSafe()) {
                    $limits[] = Limit::perMinute(Config::integer("http_rate_limits.$policy.writes_per_minute"))->by('write:'.$client);
                }
                if ($request->routeIs('admin.analytics')) {
                    $limits[] = Limit::perMinute(Config::integer('http_rate_limits.analytics_per_minute'))->by('analytics:'.$client);
                }

                return $limits;
            });
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
