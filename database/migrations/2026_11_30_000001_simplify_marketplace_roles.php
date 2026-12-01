<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const RETIRED_ROLES = ['buyer', 'supplier_sub_account'];

    public function up(): void
    {
        DB::transaction(function (): void {
            $this->renameRole('moderator', 'admin');

            if (DB::table('roles')->where('name', 'supplier_sub_account')->exists()) {
                $legacyMembers = DB::table('role_user')->join('roles', 'roles.id', '=', 'role_user.role_id')
                    ->where('roles.name', 'supplier_sub_account')->whereNull('roles.deleted_at')->select('user_id');

                // Keep the delegations that were authorized under the previous role model.
                DB::table('vendor_sub_accounts')->whereNull('deleted_at')->whereNotIn('user_id', $legacyMembers)
                    ->update(['deleted_at' => now(), 'updated_at' => now()]);
            }

            foreach (self::RETIRED_ROLES as $name) {
                DB::table('roles')->where('name', $name)->whereNull('deleted_at')->update([
                    'name' => 'retired_'.$name, 'deleted_at' => now(), 'updated_at' => now(),
                ]);
            }
        });
    }

    public function down(): void
    {
        DB::transaction(function (): void {
            $this->renameRole('admin', 'moderator');

            foreach (self::RETIRED_ROLES as $name) {
                DB::table('roles')->where('name', 'retired_'.$name)->update([
                    'name' => $name, 'deleted_at' => null, 'updated_at' => now(),
                ]);
            }
        });
    }

    private function renameRole(string $from, string $to): void
    {
        $source = DB::table('roles')->where('name', $from)->whereNull('deleted_at')->value('id');
        if ($source === null) {
            return;
        }

        $target = DB::table('roles')->where('name', $to)->value('id');
        if ($target === null) {
            DB::table('roles')->where('id', $source)->update(['name' => $to, 'updated_at' => now()]);

            return;
        }

        DB::table('role_user')->insertOrIgnoreUsing(
            ['user_id', 'role_id'],
            DB::table('role_user')->where('role_id', $source)->select('user_id')->selectRaw('? AS role_id', [$target]),
        );
        DB::table('roles')->where('id', $target)->update(['deleted_at' => null, 'updated_at' => now()]);
        DB::table('roles')->where('id', $source)->update(['deleted_at' => now(), 'updated_at' => now()]);
    }
};
