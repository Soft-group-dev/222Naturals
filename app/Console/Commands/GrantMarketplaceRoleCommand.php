<?php

namespace App\Console\Commands;

use App\Enums\MarketplaceRole;
use App\Models\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GrantMarketplaceRoleCommand extends Command
{
    protected $signature = 'marketplace:grant-role {email : Existing user email} {role : Marketplace role name}';

    protected $description = 'Grant a marketplace role to an existing user';

    public function handle(): int
    {
        $email = $this->argument('email');
        $name = $this->argument('role');
        $roleName = is_string($name) ? MarketplaceRole::tryFrom($name) : null;

        if (! is_string($email) || $roleName === null) {
            $this->error('Enter an email and one of: '.implode(', ', array_column(MarketplaceRole::cases(), 'value')));

            return self::FAILURE;
        }

        $role = Role::query()->where('name', $roleName->value)->first();

        if ($role === null) {
            $this->error('Seed the marketplace roles with MarketplaceRbacSeeder first.');

            return self::FAILURE;
        }

        $granted = DB::transaction(function () use ($email, $role): bool {
            $user = User::query()->where('email', Str::lower(trim($email)))->lockForUpdate()->first();

            if ($user === null) {
                return false;
            }

            $user->roles()->syncWithoutDetaching([$role->getKey()]);

            return true;
        }, attempts: 3);

        if (! $granted) {
            $this->error('No account matches that email.');

            return self::FAILURE;
        }

        $this->info("The {$roleName->value} role is assigned.");

        return self::SUCCESS;
    }
}
