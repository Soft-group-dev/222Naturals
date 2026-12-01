<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('marketplace_checkouts', function (Blueprint $table): void {
            $table->id();
            $table->uuid('reference')->unique();
            $table->foreignId('buyer_id')->constrained('users')->restrictOnDelete();
            $table->uuid('request_key');
            $table->string('request_hash', 64);
            $table->string('payment_method', 24);
            $table->string('delivery_method', 24);
            $table->string('customer');
            $table->string('phone', 64);
            $table->string('email');
            $table->string('address')->nullable();
            $table->text('note')->nullable();
            $table->text('bank_details')->nullable();
            $table->text('payment_url')->nullable();
            $table->string('payment_url_hash', 64)->nullable()->unique();
            $table->string('payment_reference', 191)->nullable()->unique();
            $table->timestamps();
            $table->unique(['buyer_id', 'request_key']);
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->foreignId('marketplace_checkout_id')->nullable()->constrained()->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('marketplace_checkout_id');
        });
        Schema::dropIfExists('marketplace_checkouts');
    }
};
