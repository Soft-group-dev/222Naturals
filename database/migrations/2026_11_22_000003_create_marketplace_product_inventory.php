<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_skus', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->index()->constrained()->restrictOnDelete();
            $table->string('sku_code', 64)->unique();
            $table->json('attributes')->nullable();
            $table->decimal('base_price', 24, 4)->unsigned();
            $table->char('currency', 3)->default('UZS');
            $table->unsignedInteger('stock')->default(0);
            $table->string('image')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('product_tiered_pricings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_sku_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('min_qty');
            $table->unsignedInteger('max_qty')->nullable();
            $table->decimal('unit_price', 24, 4)->unsigned();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['product_sku_id', 'min_qty'], 'tiered_pricings_sku_min_qty_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_tiered_pricings');
        Schema::dropIfExists('product_skus');
    }
};
