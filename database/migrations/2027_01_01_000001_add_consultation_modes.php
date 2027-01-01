<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('specialists', function (Blueprint $table) {
            $table->boolean('supportsClinic')->default(true);
            $table->boolean('supportsOnline')->default(false);
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->enum('consultationMode', ['clinic', 'online'])->default('clinic');
        });
    }

    public function down(): void
    {
        // Do not silently discard consultation history or specialist settings.
        if (DB::table('bookings')->where('consultationMode', 'online')->exists()
            || DB::table('specialists')->where('supportsOnline', true)->exists()
            || DB::table('specialists')->where('supportsClinic', false)->exists()) {
            throw new \RuntimeException('Cannot roll back consultation modes while online booking data or non-default specialist settings exist.');
        }

        Schema::table('bookings', function (Blueprint $table) {
            $table->dropColumn('consultationMode');
        });

        Schema::table('specialists', function (Blueprint $table) {
            $table->dropColumn(['supportsClinic', 'supportsOnline']);
        });
    }
};
