<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('group_name')->nullable();
            $table->unsignedInteger('plus_ones_allowed')->default(0);
            $table->string('invitation_token', 64)->unique();
            $table->timestamp('invited_at')->nullable();
            $table->string('import_batch_id')->nullable();
            $table->timestamps();

            $table->index('event_id');
            $table->index('import_batch_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guests');
    }
};
