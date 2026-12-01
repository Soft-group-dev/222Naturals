<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vendor_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->string('company_name');
            $table->string('license_number')->nullable();
            $table->text('factory_address')->nullable();
            $table->boolean('is_verified')->default(false);
            $table->unsignedInteger('response_time_avg')->nullable()->comment('Seconds');
            $table->decimal('rating', 3, 2)->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['is_verified', 'created_at']);
        });

        Schema::create('vendor_sub_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained('vendor_profiles')->restrictOnDelete();
            $table->foreignId('user_id')->index()->constrained()->cascadeOnDelete();
            $table->string('role_title');
            $table->json('permissions');
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['vendor_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_sub_accounts');
        Schema::dropIfExists('vendor_profiles');
    }
};
