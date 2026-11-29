<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('organizer_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('application_token', 64)->unique();
            $table->string('full_name');
            $table->string('email')->index();
            $table->string('phone', 40);
            $table->string('organization_name')->nullable();
            $table->json('event_types')->nullable();
            $table->string('valid_id_path')->nullable();       // PRIVATE disk
            $table->string('proof_path')->nullable();          // PRIVATE disk (manual mode)
            $table->string('proof_type', 30)->nullable();      // gcash_receipt only
            $table->string('proof_hash', 64)->nullable()->unique(); // sha256 duplicate guard
            $table->string('gcash_reference', 20)->nullable()->unique(); // one activation per reference
            $table->string('gcash_sender_number', 20)->nullable();
            $table->unsignedInteger('declared_amount')->nullable(); // centavos
            $table->unsignedInteger('amount')->default(20000); // centavos = ₱200.00
            $table->boolean('is_renewal')->default(false);
            $table->timestamp('proof_uploaded_at')->nullable();
            $table->string('status', 30)->default('payment_pending');
            $table->text('rejection_reason')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('organizer_applications');
    }
};
