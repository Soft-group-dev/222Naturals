<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('service_reviews')) {
            Schema::rename('service_reviews', 'product_reviews');
        }

        if (Schema::hasColumn('product_reviews', 'service_key')) {
            Schema::table('product_reviews', function (Blueprint $table) {
                $table->renameColumn('service_key', 'product_key');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('product_reviews', 'product_key')) {
            Schema::table('product_reviews', function (Blueprint $table) {
                $table->renameColumn('product_key', 'service_key');
            });
        }

        if (Schema::hasTable('product_reviews')) {
            Schema::rename('product_reviews', 'service_reviews');
        }
    }
};
