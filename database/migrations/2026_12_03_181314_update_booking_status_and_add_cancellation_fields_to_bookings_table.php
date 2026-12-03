<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {

            // Update booking statuses
            $table->enum('status', [
                'Confirmed',
                'Canceled',
                'Completed'
            ])->default('Confirmed')->change();

            // Store who canceled the booking
            $table->enum('canceledBy', [
                'Member',
                'Specialist'
            ])->nullable();

            // Store cancellation details
            $table->text('cancellationReason')->nullable();

            // Store cancellation date and time
            $table->timestamp('canceledAt')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {

            // Restore the previous booking statuses
            $table->enum('status', [
                'Pending',
                'Confirmed',
                'Canceled',
                'Completed',
                'Refunded'
            ])->default('Pending')->change();

            // Remove cancellation fields
            $table->dropColumn([
                'canceledBy',
                'cancellationReason',
                'canceledAt'
            ]);
        });
    }


};
