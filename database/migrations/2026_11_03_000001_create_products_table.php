<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 24)->default('physical')->index(); // physical | digital | service
            $table->string('category', 40)->default('care')->index();
            $table->string('sku', 64)->unique();
            $table->string('title');
            $table->string('vendor');
            $table->unsignedBigInteger('price')->default(0);
            $table->unsignedBigInteger('old_price')->nullable();
            $table->unsignedInteger('stock')->default(0);
            $table->unsignedInteger('max_stock')->default(0);
            $table->unsignedInteger('sales')->default(0);
            $table->string('image')->nullable();
            $table->json('images')->nullable(); // Array of uploaded image paths
            $table->string('tag', 64)->nullable();
            $table->string('rating', 12)->default('5.0');
            $table->longText('description')->nullable();
            $table->json('specs')->nullable();
            $table->json('option_groups')->nullable();
            $table->json('attributes')->nullable();
            $table->json('meta')->nullable();
            $table->string('status', 32)->default('Faol');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
