<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * One ticket per RSVP.
 *
 * TicketService already returns an existing ticket, but two requests arriving
 * together (the RSVP submit and the ticket screen) could both read "no ticket"
 * and insert one each. The unique index turns that race into a no-op: the
 * losing insert is caught and the winner's ticket is returned.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Keep the earliest ticket of each RSVP before enforcing uniqueness.
        DB::table('tickets')
            ->selectRaw('rsvp_id, MIN(id) as keep_id')
            ->groupBy('rsvp_id')
            ->havingRaw('COUNT(*) > 1')
            ->get()
            ->each(function ($row) {
                DB::table('tickets')
                    ->where('rsvp_id', $row->rsvp_id)
                    ->where('id', '!=', $row->keep_id)
                    ->delete();
            });

        Schema::table('tickets', function (Blueprint $table) {
            $table->unique('rsvp_id');
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropUnique(['rsvp_id']);
        });
    }
};
