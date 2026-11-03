<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('themes', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('scope', 20)->default('global'); // global | organizer
            $table->foreignId('owner_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->json('colors')->nullable();
            $table->json('fonts')->nullable();
            $table->string('preview_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['scope', 'owner_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('themes');
    }
};
