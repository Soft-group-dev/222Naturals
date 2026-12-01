<?php

namespace Tests\Feature;

use App\Enums\MarketplaceRole;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\MarketplaceRbacSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RequestRateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_site_ip_limit_expires_and_cannot_be_reset_with_forwarded_headers(): void
    {
        config(['http_rate_limits.ip_burst_per_ten_seconds' => 2]);
        $this->freezeTime();

        $this->get('/up')->assertOk();
        $this->get('/up')->assertOk();
        $this->getJson('/up', ['X-Forwarded-For' => '203.0.113.1'])
            ->assertTooManyRequests()
            ->assertHeader('Retry-After', '10')
            ->assertHeader('X-RateLimit-Remaining', '0')
            ->assertHeader('Cache-Control', 'no-store, private');

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.2'])->get('/up')->assertOk();
        $this->travel(11)->seconds();
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])->get('/up')->assertOk();
    }

    public function test_catalog_and_account_write_limits_are_independent(): void
    {
        config([
            'http_rate_limits.catalog_per_minute' => 1,
            'http_rate_limits.marketplace_api.writes_per_minute' => 1,
        ]);
        $this->seed(MarketplaceRbacSeeder::class);
        $role = Role::query()->where('name', MarketplaceRole::Supplier->value)->firstOrFail();
        [$first, $second] = User::factory()->count(2)->create()->all();
        $first->roles()->attach($role);
        $second->roles()->attach($role);

        $this->getJson(route('marketplace.catalog'))->assertOk();
        $this->getJson(route('marketplace.catalog'))->assertTooManyRequests();

        $createVendor = route('marketplace.vendors.store');
        $this->actingAs($first)->postJson($createVendor, [])->assertUnprocessable();
        $this->postJson($createVendor, [])->assertTooManyRequests()->assertHeader('Retry-After');
        $this->getJson(route('marketplace.orders.history'))->assertOk();
        $this->actingAs($second)->postJson($createVendor, [])->assertUnprocessable();
    }

    public function test_analytics_has_a_separate_budget_from_other_admin_reads(): void
    {
        config(['http_rate_limits.analytics_per_minute' => 1]);
        $this->seed(MarketplaceRbacSeeder::class);
        $admin = User::factory()->create();
        $admin->roles()->attach(Role::query()->where('name', MarketplaceRole::SuperAdmin->value)->firstOrFail());

        $this->actingAs($admin)->getJson(route('admin.analytics'))->assertOk();
        $this->getJson(route('admin.analytics', ['view' => 'time']))->assertTooManyRequests();
        $this->getJson(route('admin.payments'))->assertOk();
    }

    public function test_login_attempts_share_an_ip_budget_across_email_addresses(): void
    {
        config(['http_rate_limits.login_ip_per_minute' => 1]);

        $this->postJson(route('login.store'), ['email' => 'first@example.test', 'password' => 'incorrect'])
            ->assertUnprocessable();
        $this->postJson(route('login.store'), ['email' => 'second@example.test', 'password' => 'incorrect'])
            ->assertTooManyRequests()->assertHeader('Retry-After');
    }
}
