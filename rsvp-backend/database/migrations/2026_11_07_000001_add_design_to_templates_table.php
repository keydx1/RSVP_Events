<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table) {
            // Structured invitation design (palette, type, copy) used by the
            // Canva-style designer. Null means the template only has blocks.
            $table->json('design')->nullable()->after('blocks');
        });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table) {
            $table->dropColumn('design');
        });
    }
};
