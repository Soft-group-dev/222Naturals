<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('marketplace_visit_hours', function (Blueprint $table) {
            $table->dateTime('bucket_at');
            $table->char('visitor_key', 64);
            $table->primary(['bucket_at', 'visitor_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('marketplace_visit_hours');
    }
};
