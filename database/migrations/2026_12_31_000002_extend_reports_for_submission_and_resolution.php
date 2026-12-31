<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::connection()->getDriverName();
        if (!in_array($driver, ['mysql', 'mariadb', 'sqlite'], true)) {
            throw new RuntimeException('The reports extension supports MySQL/MariaDB and SQLite.');
        }

        // Never silently close or discard existing reports to add uniqueness.
        if (DB::table('reports')->where('status', 'Open')
            ->select('reporterId', 'targetType', 'targetId')
            ->groupBy('reporterId', 'targetType', 'targetId')
            ->havingRaw('COUNT(*) > 1')->exists()) {
            throw new RuntimeException('Duplicate open reports exist. Resolve them manually before migrating.');
        }

        Schema::table('reports', function (Blueprint $table) {
            $table->enum('targetType', ['user', 'event', 'group', 'review'])->change();
            $table->unsignedInteger('resolvedBy')->nullable();
            $table->timestamp('resolvedAt')->nullable();
            $table->text('resolutionNote')->nullable();
            $table->foreign('resolvedBy')->references('id')->on('users')->nullOnDelete();
        });

        Schema::table('reports', function (Blueprint $table) {
            // Multiple NULLs are allowed in unique indexes on both engines.
            // Only Open reports reserve the reporter/target combination.
            $table->unsignedTinyInteger('open_report_marker')->nullable()->virtualAs(
                "CASE WHEN status = 'Open' THEN 1 ELSE NULL END"
            );
            $table->unique(
                ['targetType', 'targetId', 'reporterId', 'open_report_marker'],
                'reports_open_report_unique'
            );
        });
    }

    public function down(): void
    {
        if (DB::table('reports')->where(function ($query) {
            $query->where('targetType', 'review')
                ->orWhereNotNull('resolvedBy')
                ->orWhereNotNull('resolvedAt')
                ->orWhereNotNull('resolutionNote');
        })->exists()) {
            throw new RuntimeException('Cannot roll back reports without losing review reports or resolution metadata.');
        }

        Schema::table('reports', function (Blueprint $table) {
            $table->dropUnique('reports_open_report_unique');
            $table->dropColumn('open_report_marker');
        });

        Schema::table('reports', function (Blueprint $table) {
            $table->dropForeign(['resolvedBy']);
            $table->dropColumn(['resolvedBy', 'resolvedAt', 'resolutionNote']);
            $table->enum('targetType', ['user', 'event', 'group'])->change();
        });
    }
};
