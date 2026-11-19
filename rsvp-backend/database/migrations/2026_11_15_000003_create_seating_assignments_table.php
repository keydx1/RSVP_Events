<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One row per seated guest. A guest may appear at most once across the whole
 * event (`unique guest_id`), and a seat number may be taken once per table.
 * A guest with companions reserves a consecutive block of seats starting at
 * `seat_number`; the block size is derived from their RSVP party size.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('seating_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('seating_table_id')->constrained('seating_tables')->cascadeOnDelete();
            $table->foreignId('guest_id')->constrained('guests')->cascadeOnDelete();
            $table->unsignedInteger('seat_number')->default(1);
            $table->timestamps();

            // A guest can only be seated once, so "move" is an update.
            $table->unique('guest_id');
            $table->unique(['seating_table_id', 'seat_number']);
            $table->index(['event_id', 'seating_table_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('seating_assignments');
    }
};
