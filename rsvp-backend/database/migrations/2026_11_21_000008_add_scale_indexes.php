<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Indexes for the screens that keep working when an event has thousands of
 * guests: dashboard summaries, the live check-in counter, the recent-scan list
 * and the audit trail.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rsvps', function (Blueprint $table) {
            // "last response at" and date-ordered response lists per event.
            $table->index(['event_id', 'responded_at']);
        });

        Schema::table('tickets', function (Blueprint $table) {
            // Checked-in count and duplicate detection per event.
            $table->index(['event_id', 'checked_in_at']);
        });

        Schema::table('check_ins', function (Blueprint $table) {
            // The scanner screen's recent-scans list.
            $table->index(['event_id', 'scanned_at']);
        });

        Schema::table('announcements', function (Blueprint $table) {
            $table->index(['audience', 'published_at']);
        });

        Schema::table('audit_logs', function (Blueprint $table) {
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::table('audit_logs', fn (Blueprint $table) => $table->dropIndex(['created_at']));
        Schema::table('announcements', fn (Blueprint $table) => $table->dropIndex(['audience', 'published_at']));
        Schema::table('check_ins', fn (Blueprint $table) => $table->dropIndex(['event_id', 'scanned_at']));
        Schema::table('tickets', fn (Blueprint $table) => $table->dropIndex(['event_id', 'checked_in_at']));
        Schema::table('rsvps', fn (Blueprint $table) => $table->dropIndex(['event_id', 'responded_at']));
    }
};
