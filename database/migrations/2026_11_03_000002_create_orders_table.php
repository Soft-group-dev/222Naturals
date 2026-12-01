<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_code', 64)->unique();
            $table->string('customer');
            $table->string('phone', 64);
            $table->string('item_title');
            $table->string('pillar', 24)->default('physical')->index();
            $table->unsignedBigInteger('amount')->default(0);
            $table->unsignedBigInteger('margin')->default(0);
            $table->string('fulfillment')->nullable();
            $table->string('payment', 32)->default('Payme');
            $table->string('status', 32)->default('Jarayonda');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
