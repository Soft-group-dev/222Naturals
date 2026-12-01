<?php

namespace Tests\Feature;

use App\Enums\MarketplacePermission as Ability;
use App\Enums\MarketplaceRole;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\MarketplaceRbacSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;
use Tests\TestCase;

class MarketplaceRbacTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(MarketplaceRbacSeeder::class);
    }

    public function test_seeded_permissions_and_admin_routes_enforce_roles(): void
    {
        $this->seed(MarketplaceRbacSeeder::class);
        $this->assertDatabaseCount('roles', count(MarketplaceRole::cases()));
        $this->assertDatabaseCount('permissions', count(Ability::cases()));

        $this->get(route('admin'))->assertRedirect(route('login'));

        $buyer = User::factory()->create();
        $this->assertTrue($buyer->can(Ability::PurchaseRetail));
        $this->assertTrue($buyer->can(Ability::PurchaseWholesale));
        $this->assertTrue($buyer->can(Ability::RequestSample));
        $this->assertTrue($buyer->can(Ability::CreateRfq));
        $this->actingAs($buyer)->get(route('admin'))->assertForbidden();
        $this->get(route('dashboard'))->assertForbidden();
        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('sidebarNavigation.roles.0', 'buyer')
            ->where('sidebarNavigation.canAccessDashboard', false)
            ->where('sidebarNavigation.canBuy', true)
            ->has('sidebarNavigation.admin', 0));

        $admin = $this->userWithRole(MarketplaceRole::Admin);
        $this->assertTrue($admin->can(Ability::ReviewVendorKyb));
        $this->assertTrue($admin->can(Ability::ModerateProducts));
        $this->assertTrue($admin->can(Ability::ResolveDisputes));
        $this->assertFalse($admin->can(Ability::ManageCommissions));
        $this->assertFalse($admin->can(Ability::ManageRoles));
        $this->assertFalse($admin->can(Ability::ManageFinances));
        $this->assertFalse($admin->can(Ability::CreateVendorProfile));
        $this->actingAs($admin)->get(route('admin'))->assertInertia(fn (Assert $page) => $page
            ->component('marketplace-admin')
            ->where('access.kyb', true)->where('access.payments', false)
            ->where('sidebarNavigation.admin.users', false));
    }

    public function test_console_grants_a_role_idempotently_and_persisted_permissions_apply(): void
    {
        $user = User::factory()->create();

        $arguments = ['email' => strtoupper($user->email), 'role' => MarketplaceRole::SuperAdmin->value];
        $this->artisan('marketplace:grant-role', $arguments)->assertSuccessful();
        $this->artisan('marketplace:grant-role', $arguments)->assertSuccessful();

        $this->assertSame(1, $user->roles()->count());
        $this->assertTrue($user->can(Ability::ManageCommissions));
        $this->assertTrue($user->can(Ability::ManageRoles));
        $vendor = $this->userWithRole(MarketplaceRole::Supplier)->vendorProfile()->create(['company_name' => 'Supplier']);
        foreach (Ability::cases() as $ability) {
            $this->assertTrue($user->can($ability, $ability->requiresVendor() ? $vendor : []), $ability->value);
        }
        $this->actingAs($user)->get(route('admin'))
            ->assertInertia(fn (Assert $page) => $page->component('marketplace-admin')->where('access.analytics', true));

        Permission::query()->where('name', Ability::AccessAdmin->value)->firstOrFail()->delete();
        $this->get(route('admin'))->assertForbidden();
        $this->seed(MarketplaceRbacSeeder::class);
        $this->get(route('admin'))->assertOk();
    }

    public function test_supplier_can_delegate_and_revoke_only_within_its_own_vendor(): void
    {
        $supplier = $this->userWithRole(MarketplaceRole::Supplier);
        $vendor = $supplier->vendorProfile()->create(['company_name' => 'First supplier']);
        $otherSupplier = $this->userWithRole(MarketplaceRole::Supplier);
        $otherVendor = $otherSupplier->vendorProfile()->create(['company_name' => 'Second supplier']);
        $member = User::factory()->create();
        $blocked = User::factory()->create()->forceFill(['blocked_at' => now()]);
        $blocked->save();

        $this->assertTrue($supplier->can(Ability::ManageSkus, $vendor));
        $this->assertFalse($supplier->can(Ability::ManageSkus, $otherVendor));
        $this->assertFalse($supplier->can(Ability::ManageSkus));
        $this->assertFalse($member->can(Ability::ViewVendorOrders, $vendor));
        $this->assertFalse($member->can(Ability::AccessDashboard));

        $grant = ['role_title' => 'Support', 'permissions' => [Ability::ViewVendorOrders->value, Ability::UseVendorChat->value]];
        $update = route('vendors.sub-accounts.update', [$vendor, $member]);
        $revoke = route('vendors.sub-accounts.destroy', [$vendor, $member]);

        $this->actingAs($otherSupplier)->putJson($update, $grant)->assertForbidden();
        $this->actingAs($supplier)->putJson(route('vendors.sub-accounts.update', [$vendor, $blocked]), $grant)
            ->assertUnprocessable()->assertJsonValidationErrors('member');
        $this->putJson($update, [...$grant, 'permissions' => [Ability::ManageCommissions->value]])
            ->assertUnprocessable()->assertJsonValidationErrors('permissions');
        $this->putJson($update, $grant)->assertNoContent();
        $membership = $member->vendorSubAccounts()->firstOrFail();

        $this->assertTrue($member->can(Ability::ViewVendorOrders, $vendor));
        $this->assertTrue($member->can(Ability::UseVendorChat, $vendor));
        $this->assertFalse($member->can(Ability::ManageSkus, $vendor));
        $this->assertFalse($member->can(Ability::ViewVendorOrders, $otherVendor));
        $this->actingAs($member)->get(route('dashboard', ['section' => 'vendor-orders', 'vendor' => $vendor->id]))
            ->assertInertia(fn (Assert $page) => $page
                ->component('account-dashboard')
                ->where('sidebarNavigation.roles.0', 'buyer')
                ->has('sidebarNavigation.vendors', 1)
                ->where('sidebarNavigation.vendors.0.id', $vendor->id)
                ->where('sidebarNavigation.vendors.0.orders', true)
                ->where('sidebarNavigation.vendors.0.manageOrders', false)
                ->where('sidebarNavigation.vendors.0.products', false));
        $this->actingAs($member)->putJson($update, $grant)->assertForbidden();

        $this->actingAs($supplier)->deleteJson($revoke)->assertNoContent();
        $this->assertFalse($member->can(Ability::ViewVendorOrders, $vendor));
        $this->actingAs($member)->get(route('dashboard'))->assertForbidden();
        $this->actingAs($supplier);
        $this->putJson($update, $grant)->assertNoContent();
        $this->assertTrue($member->vendorSubAccounts()->firstOrFail()->is($membership));

        $supplier->roles()->detach();
        $this->assertFalse($member->can(Ability::ViewVendorOrders, $vendor));
        $this->assertFalse($member->can(Ability::AccessDashboard));
    }

    public function test_legacy_roles_migrate_to_three_roles_without_reactivating_old_delegations(): void
    {
        $moderator = User::factory()->create();
        $member = User::factory()->create();
        $buyer = User::factory()->create();
        $supplier = $this->userWithRole(MarketplaceRole::Supplier);
        $vendor = $supplier->vendorProfile()->create(['company_name' => 'Legacy supplier']);

        foreach (['moderator' => $moderator, 'supplier_sub_account' => $member, 'buyer' => $buyer] as $name => $account) {
            $account->roles()->attach(DB::table('roles')->insertGetId(['name' => $name]));
        }
        foreach ([$member, $buyer] as $account) {
            $vendor->subAccounts()->create(['user_id' => $account->id, 'role_title' => 'Support', 'permissions' => [Ability::ViewVendorOrders->value]]);
        }

        $migration = require database_path('migrations/2026_11_30_000001_simplify_marketplace_roles.php');
        $migration->up();
        $this->seed(MarketplaceRbacSeeder::class);

        $this->assertSame(['admin', 'super_admin', 'supplier'], DB::table('roles')->whereNull('deleted_at')->orderBy('name')->pluck('name')->all());
        $this->assertSame(MarketplaceRole::Admin, $moderator->roles()->sole()->name);
        $this->assertTrue($moderator->can(Ability::ModerateProducts));
        $this->assertFalse($moderator->can(Ability::ManageUsers));
        $this->assertTrue($buyer->can(Ability::PurchaseRetail));
        $this->assertSame(0, $member->roles()->count());
        $this->assertTrue($member->can(Ability::ViewVendorOrders, $vendor));
        $this->assertFalse($buyer->can(Ability::ViewVendorOrders, $vendor));
    }

    public function test_public_registration_cannot_assign_a_privileged_role(): void
    {
        $this->skipUnlessFortifyHas(Features::registration());

        $this->post(route('register.store'), [
            'name' => 'New buyer',
            'email' => 'buyer@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => MarketplaceRole::SuperAdmin->value,
        ])->assertRedirect(route('home', absolute: false));

        $user = User::query()->where('email', 'buyer@example.com')->firstOrFail();
        $this->assertSame(0, $user->roles()->count());
        $this->assertTrue($user->can(Ability::PurchaseRetail));
        $this->assertFalse($user->can(Ability::AccessAdmin));
        $this->get(route('admin'))->assertForbidden();
    }

    private function userWithRole(MarketplaceRole $role): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::query()->where('name', $role->value)->firstOrFail());

        return $user;
    }
}
