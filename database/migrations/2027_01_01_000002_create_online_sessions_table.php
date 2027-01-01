<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('online_sessions', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('bookingId')->unique();
            $table->foreign('bookingId')->references('id')->on('bookings')->cascadeOnDelete();
            $table->string('provider', 30);
            $table->string('providerCallId', 80)->unique();
            $table->string('status', 20)->default('pending')->index();
            $table->dateTime('startedAt')->nullable();
            $table->dateTime('endedAt')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        // Never drop the mapping to live or historical provider calls silently.
        if (\Illuminate\Support\Facades\DB::table('online_sessions')->exists()) {
            throw new \RuntimeException('Online session history exists; close and preserve sessions before rolling back.');
        }
        Schema::dropIfExists('online_sessions');
    }
};
