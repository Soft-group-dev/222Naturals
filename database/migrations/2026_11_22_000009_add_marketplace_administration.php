<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('blocked_at')->nullable()->index();
        });

        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->foreignId('reviewed_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->enum('kyb_status', ['pending', 'approved', 'rejected'])->default('pending')->index();
            $table->json('kyb_documents')->nullable();
            $table->text('kyb_note')->nullable();
            $table->timestamp('reviewed_at')->nullable();
        });

        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('reviewed_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->enum('moderation_status', ['pending', 'approved', 'rejected'])->default('pending')->index();
            $table->text('moderation_note')->nullable();
            $table->timestamp('reviewed_at')->nullable();
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->boolean('is_sample')->default(false);
            $table->index(['currency', 'created_at']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('category', 40)->nullable()->index();
        });

        Schema::table('disputes', function (Blueprint $table) {
            $table->foreignId('resolved_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->enum('outcome', ['release', 'refund'])->nullable();
            $table->string('previous_order_status', 32)->nullable();
            $table->timestamp('resolved_at')->nullable();
        });

        Schema::table('escrow_transactions', function (Blueprint $table) {
            $table->string('refund_ref', 191)->nullable()->unique();
            $table->index('held_at');
        });

        Schema::create('commission_rules', function (Blueprint $table) {
            $table->id();
            $table->string('scope_key', 64)->unique();
            $table->string('category', 40)->nullable()->index();
            $table->foreignId('vendor_id')->nullable()->index()->constrained('vendor_profiles')->restrictOnDelete();
            $table->unsignedSmallInteger('basis_points');
            $table->timestamps();
            $table->softDeletes();
        });

        DB::transaction(function (): void {
            DB::table('vendor_profiles')->where('is_verified', true)->update(['kyb_status' => 'approved']);
            DB::table('products')->where('status', 'Faol')->update(['moderation_status' => 'approved']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commission_rules');

        Schema::table('escrow_transactions', function (Blueprint $table) {
            $table->dropUnique(['refund_ref']);
            $table->dropIndex(['held_at']);
            $table->dropColumn('refund_ref');
        });

        Schema::table('disputes', function (Blueprint $table) {
            $table->dropForeign(['resolved_by']);
            $table->dropIndex(['resolved_by']);
            $table->dropColumn(['resolved_by', 'outcome', 'previous_order_status', 'resolved_at']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->dropIndex(['category']);
            $table->dropColumn('category');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['currency', 'created_at']);
            $table->dropColumn('is_sample');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropForeign(['reviewed_by']);
            $table->dropIndex(['reviewed_by']);
            $table->dropIndex(['moderation_status']);
            $table->dropColumn(['reviewed_by', 'moderation_status', 'moderation_note', 'reviewed_at']);
        });

        Schema::table('vendor_profiles', function (Blueprint $table) {
            $table->dropForeign(['reviewed_by']);
            $table->dropIndex(['reviewed_by']);
            $table->dropIndex(['kyb_status']);
            $table->dropColumn(['reviewed_by', 'kyb_status', 'kyb_documents', 'kyb_note', 'reviewed_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['blocked_at']);
            $table->dropColumn('blocked_at');
        });
    }
};
