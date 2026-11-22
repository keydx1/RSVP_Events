<?php
// Migration to create the attendance_responses table
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Attendance confirmations collected from a shared invitation link.
 *
 * A row belongs to one event (which owns the edited template the link renders),
 * so every response is automatically tied to the correct link and design.
 * `guest_id` is filled when the visitor opened a personal token link, letting
 * the organizer tell a named invitee from a link-only respondent.
 *
 * `name_key` is the lower-cased, whitespace-collapsed name. Paired with the
 * event it turns an accidental double submission into an update of the same
 * row instead of a duplicate attendee.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_responses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('guest_id')->nullable()->constrained('guests')->nullOnDelete();
            $table->foreignId('template_id')->nullable()->constrained('templates')->nullOnDelete();
            $table->string('attendee_name', 120);
            $table->string('name_key', 120);
            $table->string('status', 20); // attending|not_attending
            $table->text('reason')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'name_key']);
            $table->index(['event_id', 'status']);
            $table->index(['event_id', 'submitted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_responses');
    }
};
