<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function (): void {
            DB::table('permissions')->upsert([
                ['name' => 'site_settings.manage', 'deleted_at' => null, 'created_at' => now(), 'updated_at' => now()],
            ], ['name'], ['deleted_at', 'updated_at']);

            $permission = DB::table('permissions')->where('name', 'site_settings.manage')->value('id');
            $superAdmin = DB::table('roles')->where('name', 'super_admin')->whereNull('deleted_at')->value('id');
            if ($superAdmin !== null) {
                DB::table('permission_role')->insertOrIgnore(['role_id' => $superAdmin, 'permission_id' => $permission]);
            }
        });

        Schema::create('site_settings', function (Blueprint $table): void {
            $table->unsignedTinyInteger('id')->primary();
            $table->string('name', 60);
            $table->string('description', 500)->nullable();
            $table->string('contact_phone', 32)->nullable();
            $table->string('contact_email')->nullable();
            $table->string('support_hours', 100)->nullable();
            $table->string('telegram_url', 500)->nullable();
            $table->string('instagram_url', 500)->nullable();
            $table->string('youtube_url', 500)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        DB::table('permissions')->where('name', 'site_settings.manage')->delete();
        Schema::dropIfExists('site_settings');
    }
};
