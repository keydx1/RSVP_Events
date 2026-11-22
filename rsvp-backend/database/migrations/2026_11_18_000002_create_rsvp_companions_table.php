<?php
// Migration to create the rsvp_companions table
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Named companions a guest brings with them.
 *
 * A companion belongs to the guest's party, not to a seat: seating is stored on
 * the party's assignment (the primary guest row reserves a consecutive block,
 * one seat per person), so editing or removing a companion never orphans a
 * seat. `guest_count` on the RSVP is always kept in step with this table.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rsvp_companions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('guest_id')->constrained('guests')->cascadeOnDelete();
            $table->string('name', 180);
            $table->string('email')->nullable();
            $table->string('phone', 40)->nullable();
            $table->text('dietary_restrictions')->nullable();
            $table->timestamps();

            $table->index(['event_id', 'guest_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rsvp_companions');
    }
};
