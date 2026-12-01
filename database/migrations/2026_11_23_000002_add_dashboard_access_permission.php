<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function (): void {
            DB::table('permissions')->insertOrIgnore([
                'name' => 'dashboard.access',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $permission = DB::table('permissions')->where('name', 'dashboard.access')->value('id');
            $roles = DB::table('roles')->whereNull('deleted_at')
                ->whereIn('name', ['super_admin', 'moderator', 'supplier', 'supplier_sub_account'])
                ->pluck('id');

            DB::table('permission_role')->insertOrIgnore($roles->map(fn (int $role): array => [
                'role_id' => $role,
                'permission_id' => $permission,
            ])->all());
        });
    }

    public function down(): void
    {
        DB::table('permissions')->where('name', 'dashboard.access')->delete();
    }
};
