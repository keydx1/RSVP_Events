<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** A seating table has its own number, separate from its name. */
    public function up(): void
    {
        Schema::table('seating_tables', function (Blueprint $table) {
            $table->string('number', 20)->nullable()->after('name');
        });
    }

    public function down(): void
    {
        Schema::table('seating_tables', function (Blueprint $table) {
            $table->dropColumn('number');
        });
    }
};
