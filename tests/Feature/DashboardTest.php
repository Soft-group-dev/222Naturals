<?php

namespace Tests\Feature;

use App\Enums\MarketplacePermission;
use App\Enums\MarketplaceRole;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\MarketplaceRbacSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page()
    {
        $response = $this->get(route('dashboard'));
        $response->assertRedirect(route('login'));
    }

    public function test_only_roles_with_dashboard_permission_can_visit_the_dashboard(): void
    {
        $this->seed(MarketplaceRbacSeeder::class);
        $buyer = User::factory()->create();

        $this->actingAs($buyer)->get(route('dashboard'))->assertForbidden();
        foreach (MarketplaceRole::cases() as $role) {
            $worker = User::factory()->create();
            $worker->roles()->attach(Role::query()->where('name', $role->value)->firstOrFail());
            $this->actingAs($worker)->get(route('dashboard'))->assertOk();
        }

        Permission::query()->where('name', MarketplacePermission::AccessDashboard->value)->firstOrFail()->delete();
        $this->get(route('dashboard'))->assertForbidden();
    }

    public function test_buyers_can_use_the_storefront_without_access_to_panel_pages(): void
    {
        $this->seed(MarketplaceRbacSeeder::class);
        $buyer = User::factory()->create();

        $this->get('/marketplace')->assertNotFound();
        $this->actingAs($buyer);
        $this->get('/marketplace?section=orders')->assertNotFound();
        $this->get('/marketplace?section=rfq')->assertNotFound();
        $this->get(route('dashboard', ['section' => 'profile']))->assertForbidden();

        foreach (['/settings', '/settings/profile', '/settings/security', '/settings/appearance'] as $url) {
            $this->get($url)->assertForbidden();
        }

        foreach (['home', 'cart', 'checkout'] as $route) {
            $this->get(route($route))->assertOk();
        }
    }
}
