<?php

namespace Database\Seeders;

use App\Enums\MarketplacePermission as Ability;
use App\Enums\MarketplaceRole;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class MarketplaceRbacSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            Permission::query()->upsert(
                array_map(fn (Ability $permission): array => ['name' => $permission->value, 'deleted_at' => null], Ability::cases()),
                ['name'],
                ['deleted_at'],
            );

            Role::query()->upsert(
                array_map(fn (MarketplaceRole $role): array => ['name' => $role->value, 'deleted_at' => null], MarketplaceRole::cases()),
                ['name'],
                ['deleted_at'],
            );

            $permissionIds = Permission::query()->pluck('id', 'name');

            foreach (MarketplaceRole::cases() as $roleName) {
                $role = Role::query()->where('name', $roleName->value)->firstOrFail();
                $role->permissions()->sync(array_map(
                    fn (Ability $permission): int => $permissionIds->get($permission->value),
                    $this->permissionsFor($roleName),
                ));
            }
        });
    }

    /** @return list<Ability> */
    private function permissionsFor(MarketplaceRole $role): array
    {
        return match ($role) {
            MarketplaceRole::SuperAdmin => Ability::cases(),
            MarketplaceRole::Admin => [
                Ability::AccessDashboard, Ability::AccessAdmin, Ability::ReviewVendorKyb, Ability::ModerateProducts, Ability::ResolveDisputes,
            ],
            MarketplaceRole::Supplier => [
                Ability::AccessDashboard,
                Ability::CreateVendorProfile,
                ...array_values(array_filter(Ability::cases(), fn (Ability $permission): bool => $permission->requiresVendor())),
            ],
        };
    }
}
