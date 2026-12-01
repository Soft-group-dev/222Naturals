<?php

namespace Tests;

use App\Enums\MarketplaceRole;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\MarketplaceRbacSeeder;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Fortify\Features;

abstract class TestCase extends BaseTestCase
{
    protected function createStaffUser(): User
    {
        $this->seed(MarketplaceRbacSeeder::class);
        $role = Role::query()->where('name', MarketplaceRole::Admin->value)->firstOrFail();

        return User::factory()->hasAttached($role, relationship: 'roles')->create();
    }

    protected function skipUnlessFortifyHas(string $feature, ?string $message = null): void
    {
        if (! Features::enabled($feature)) {
            $this->markTestSkipped($message ?? "Fortify feature [{$feature}] is not enabled.");
        }
    }
}
