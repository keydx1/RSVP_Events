<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * "How many companions are you bringing?" is optional on the link's attendance
 * form, so a blank answer simply stores 0 (the attendee is coming alone).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendance_responses', function (Blueprint $table) {
            $table->unsignedTinyInteger('companion_count')->default(0)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('attendance_responses', function (Blueprint $table) {
            $table->dropColumn('companion_count');
        });
    }
};
