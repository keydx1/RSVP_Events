<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** GCash references can be up to 20 digits, so 13 characters was too short. */
    public function up(): void
    {
        Schema::table('organizer_applications', function (Blueprint $table) {
            $table->string('gcash_reference', 20)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('organizer_applications', function (Blueprint $table) {
            $table->string('gcash_reference', 13)->nullable()->change();
        });
    }
};
