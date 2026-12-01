<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('customer')->default('')->change();
            $table->string('phone', 64)->default('')->change();
            $table->string('item_title')->default('')->change();
            // Existing orders can contain localized status labels.
            $table->string('status', 32)->default('pending')->change();
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('buyer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('vendor_id')->nullable()->constrained('vendor_profiles')->restrictOnDelete();
            $table->foreignId('rfq_quotation_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->decimal('total_amount', 24, 4)->unsigned()->nullable();
            $table->decimal('commission_fee', 24, 4)->unsigned()->default(0);
            $table->decimal('shipping_cost', 24, 4)->unsigned()->default(0);
            $table->char('currency', 3)->default('UZS');
            $table->enum('incoterms', ['EXW', 'FOB', 'CIF', 'DDP'])->nullable();
            $table->softDeletes();

            $table->index(['buyer_id', 'created_at']);
            $table->index(['vendor_id', 'status', 'created_at']);
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign(['buyer_id']);
            $table->dropForeign(['vendor_id']);
            $table->dropForeign(['rfq_quotation_id']);
            $table->dropUnique(['rfq_quotation_id']);
            $table->dropIndex(['buyer_id', 'created_at']);
            $table->dropIndex(['vendor_id', 'status', 'created_at']);
            $table->dropIndex(['status', 'created_at']);
            $table->dropColumn([
                'buyer_id',
                'vendor_id',
                'rfq_quotation_id',
                'total_amount',
                'commission_fee',
                'shipping_cost',
                'currency',
                'incoterms',
            ]);
            $table->dropSoftDeletes();
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->string('customer')->change();
            $table->string('phone', 64)->change();
            $table->string('item_title')->change();
            $table->string('status', 32)->default('Jarayonda')->change();
        });
    }
};
