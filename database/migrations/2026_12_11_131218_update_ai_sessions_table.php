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
        Schema::table('ai_sessions', function (Blueprint $table) {
            $table->dropColumn(['userInput', 'recommendations']);
            $table->string('title')->nullable()->after('userId');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('ai_sessions', function (Blueprint $table) {
            $table->json('userInput')->nullable();
            $table->json('recommendations')->nullable();
            $table->dropColumn('title');
        });
    }
};
