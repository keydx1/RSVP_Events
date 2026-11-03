<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('check_ins', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('ticket_id')->nullable()->constrained('tickets')->nullOnDelete();
            $table->foreignId('guest_id')->nullable()->constrained('guests')->nullOnDelete();
            $table->foreignId('scanned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('device_info')->nullable();
            $table->timestamp('scanned_at')->nullable();
            $table->string('result', 20)->default('success'); // success|duplicate|invalid
            $table->timestamps();

            $table->index(['event_id', 'result']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('check_ins');
    }
};
