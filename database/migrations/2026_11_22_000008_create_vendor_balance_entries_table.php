<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vendor_balance_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained('vendor_profiles')->restrictOnDelete();
            $table->foreignId('escrow_transaction_id')->unique()->constrained()->restrictOnDelete();
            $table->char('currency', 3);
            $table->decimal('amount', 24, 4)->unsigned();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['vendor_id', 'currency']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_balance_entries');
    }
};
