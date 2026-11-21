<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('organizer_application_id')->nullable()
                ->constrained('organizer_applications')->nullOnDelete();
            $table->string('provider', 30)->default('gcash_manual'); // gcash_manual | paymongo
            $table->string('provider_payment_id', 120)->nullable()->unique();
            $table->string('provider_checkout_id', 120)->nullable()->index();
            $table->unsignedInteger('amount');                 // centavos
            $table->char('currency', 3)->default('PHP');
            $table->string('status', 20)->default('pending');  // pending | paid | failed | refunded
            $table->timestamp('paid_at')->nullable();
            $table->json('raw_payload')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
