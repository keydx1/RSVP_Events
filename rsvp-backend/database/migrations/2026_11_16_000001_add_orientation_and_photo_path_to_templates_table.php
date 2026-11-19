<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Portrait/landscape choice and the uploaded invitation photo.
 *
 * The full design (placement, fit, zoom, focal point) still lives in the
 * `design` JSON column; these two columns make the chosen orientation and the
 * uploaded file explicit at the database level so they can be listed and
 * verified without decoding the whole design.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table) {
            $table->string('orientation', 12)->default('portrait')->after('design');
            $table->string('photo_path')->nullable()->after('orientation');
        });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table) {
            $table->dropColumn(['orientation', 'photo_path']);
        });
    }
};
