<?php

namespace App\Services;

use App\Enums\EscrowStatus;
use App\Enums\MarketplacePermission as Ability;
use App\Enums\MarketplaceRole;
use App\Models\Role;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MarketplaceUsers
{
    /** @return LengthAwarePaginator<int, User> */
    public function search(string $query): LengthAwarePaginator
    {
        return User::query()->select(['id', 'name', 'email', 'blocked_at', 'created_at'])
            ->with('roles:id,name')
            ->when($query !== '', fn ($users) => $users->where(fn ($match) => $match
                ->where('name', 'like', '%'.$query.'%')->orWhere('email', 'like', '%'.$query.'%')))
            ->latest('id')->paginate(20);
    }

    /** @param list<string> $names */
    public function assignRoles(User $actor, User $target, array $names): void
    {
        Gate::forUser($actor)->authorize(Ability::ManageRoles);

        DB::transaction(function () use ($target, $names): void {
            $target = $this->lockTarget($target);

            if (! in_array(MarketplaceRole::SuperAdmin->value, $names, true)) {
                $this->ensureOtherAdmin($target);
            }

            $roles = Role::query()->whereIn('name', $names)->pluck('id');

            if ($roles->count() !== count($names)) {
                throw ValidationException::withMessages(['roles' => 'Tanlangan rollardan biri mavjud emas.']);
            }

            $target->roles()->sync($roles->all());
        }, attempts: 3);
    }

    public function block(User $actor, User $target, bool $blocked): void
    {
        Gate::forUser($actor)->authorize(Ability::ManageUsers);

        DB::transaction(function () use ($actor, $target, $blocked): void {
            $target = $this->lockTarget($target);

            if ($blocked) {
                if ($actor->is($target)) {
                    throw ValidationException::withMessages(['blocked' => 'O‘z akkauntingizni bloklab bo‘lmaydi.']);
                }

                $this->ensureOtherAdmin($target);
                $target->setRememberToken(Str::random(60));

                if (config('session.driver') === 'database') {
                    DB::connection(config('session.connection'))->table(config('session.table', 'sessions'))
                        ->where('user_id', $target->id)->delete();
                }
            }

            $target->forceFill(['blocked_at' => $blocked ? ($target->blocked_at ?? now()) : null])->save();
        }, attempts: 3);
    }

    public function deleteSelf(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $target = $this->lockTarget($user);
            $this->ensureOtherAdmin($target);

            if ($target->orders()->whereHas('escrowTransaction', fn ($query) => $query->where('status', EscrowStatus::Held->value))->exists()
                || $target->vendorProfile()->whereHas('orders.escrowTransaction', fn ($query) => $query->where('status', EscrowStatus::Held->value))->exists()) {
                throw ValidationException::withMessages(['password' => 'Faol eskrou hisob-kitobi yakunlangach akkauntni o‘chirish mumkin.']);
            }

            $target->delete();
        }, attempts: 3);
    }

    private function lockTarget(User $user): User
    {
        Role::query()->where('name', MarketplaceRole::SuperAdmin->value)->lockForUpdate()->first();

        return User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
    }

    private function ensureOtherAdmin(User $target): void
    {
        $role = MarketplaceRole::SuperAdmin->value;

        if ($target->blocked_at === null && $target->roles()->where('name', $role)->exists()
            && ! User::query()->whereNull('blocked_at')->whereKeyNot($target->id)
                ->whereHas('roles', fn ($roles) => $roles->where('name', $role))->exists()) {
            throw ValidationException::withMessages(['roles' => 'Kamida bitta faol super_admin saqlanishi kerak.']);
        }
    }
}
