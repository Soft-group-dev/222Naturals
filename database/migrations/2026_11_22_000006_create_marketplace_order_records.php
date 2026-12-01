<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('product_sku_id')->nullable()->index()->constrained()->restrictOnDelete();
            $table->string('title');
            $table->string('sku_code', 64)->nullable();
            $table->json('attributes')->nullable();
            $table->unsignedInteger('quantity');
            $table->decimal('unit_price', 24, 4)->unsigned();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('escrow_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained()->restrictOnDelete();
            $table->decimal('amount', 24, 4)->unsigned();
            $table->enum('status', ['held', 'released', 'refunded'])->default('held');
            $table->string('gateway_ref', 191)->nullable()->unique();
            $table->timestamp('held_at')->nullable();
            $table->timestamp('released_at')->nullable()->index();
            $table->timestamp('refunded_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('disputes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->restrictOnDelete();
            $table->foreignId('opened_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->text('reason');
            $table->json('evidence')->nullable();
            $table->text('admin_decision')->nullable();
            $table->enum('status', ['open', 'under_review', 'resolved'])->default('open');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['order_id', 'status']);
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('disputes');
        Schema::dropIfExists('escrow_transactions');
        Schema::dropIfExists('order_items');
    }
};
