<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rsvps', function (Blueprint $table) {
            // Why the guest cannot attend. Kept separate from `message` so the
            // organizer's "not attending" list always has a real reason to show.
            $table->text('decline_reason')->nullable()->after('message');
        });
    }

    public function down(): void
    {
        Schema::table('rsvps', function (Blueprint $table) {
            $table->dropColumn('decline_reason');
        });
    }
};
