<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rfqs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('buyer_id')->index()->nullable()->constrained('users')->nullOnDelete();
            $table->string('title');
            $table->json('specifications');
            $table->decimal('target_price', 24, 4)->unsigned()->nullable();
            $table->char('currency', 3)->default('UZS');
            $table->unsignedInteger('quantity');
            $table->dateTime('deadline');
            $table->enum('status', ['open', 'awarded', 'closed', 'cancelled'])->default('open');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'deadline']);
        });

        Schema::create('rfq_quotations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rfq_id')->constrained()->restrictOnDelete();
            $table->foreignId('vendor_id')->index()->constrained('vendor_profiles')->restrictOnDelete();
            $table->decimal('offered_price', 24, 4)->unsigned();
            $table->unsignedInteger('delivery_days');
            $table->text('notes')->nullable();
            $table->enum('status', ['pending', 'accepted', 'rejected', 'withdrawn'])->default('pending');
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['rfq_id', 'vendor_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rfq_quotations');
        Schema::dropIfExists('rfqs');
    }
};
