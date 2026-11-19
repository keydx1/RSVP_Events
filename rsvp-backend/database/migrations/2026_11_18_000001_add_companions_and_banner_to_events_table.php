<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Plus-one settings and the banner customisation for an event.
 *
 * Companions are stored per RSVP (see `rsvp_companions`), while the event keeps
 * the policy: whether companions are allowed and how many per invitation.
 * The banner is one JSON document — image path, copy, palette and framing — so
 * a design can grow without another table or a column per option.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            // Null = legacy event: the per-guest `plus_ones_allowed` allowance
            // keeps working exactly as it did before this policy existed.
            $table->boolean('plus_ones_enabled')->nullable()->default(null)->after('capacity');
            $table->unsignedInteger('max_companions')->default(2)->after('plus_ones_enabled');
            $table->json('banner')->nullable()->after('banner_path');
        });

        Schema::table('seating_tables', function (Blueprint $table) {
            // round | rectangular | individual — drives the seating chart.
            $table->string('shape', 20)->default('round')->after('capacity');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['plus_ones_enabled', 'max_companions', 'banner']);
        });

        Schema::table('seating_tables', function (Blueprint $table) {
            $table->dropColumn('shape');
        });
    }
};
