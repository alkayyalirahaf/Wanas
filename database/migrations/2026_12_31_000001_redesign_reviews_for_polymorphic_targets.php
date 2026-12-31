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
            throw new RuntimeException('The review redesign supports MySQL/MariaDB and SQLite.');
        }

        $legacyUniqueIndex = $this->verifiedLegacyBookingIndex();

        // Validate every legacy review, including soft-deleted rows, before any DDL.
        // Do not invent a rating, truncate a comment or discard an orphaned review.
        $this->legacyReviews()->chunkById(500, function ($reviews): void {
            foreach ($reviews as $review) {
                if ($review->reviewerId === null || $review->specialistId === null
                    || $review->existingReviewerId === null || $review->existingSpecialistId === null) {
                    throw new RuntimeException("Review {$review->id} has no valid booking, reviewer or specialist.");
                }

                if (filter_var($review->rating, FILTER_VALIDATE_INT, [
                    'options' => ['min_range' => 1, 'max_range' => 5],
                ]) === false) {
                    throw new RuntimeException("Review {$review->id} has an invalid or missing rating.");
                }

                if ($review->comment !== null && mb_strlen($review->comment) > 1000) {
                    throw new RuntimeException("Review {$review->id} has a comment longer than 1000 characters.");
                }
            }
        }, 'reviews.id', 'id');

        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedInteger('userId')->nullable();
            $table->enum('reviewable_type', ['specialist', 'group'])->nullable();
            $table->unsignedInteger('reviewable_id')->nullable();
            $table->boolean('isHidden')->default(false);
            $table->unsignedInteger('moderatedBy')->nullable();
            $table->text('moderationReason')->nullable();
            $table->timestamp('moderatedAt')->nullable();
        });

        // Backfill from the original booking without touching review content or timestamps.
        DB::transaction(function (): void {
            $this->legacyReviews()->chunkById(500, function ($reviews): void {
                foreach ($reviews as $review) {
                    DB::table('reviews')->where('id', $review->id)->update([
                        'userId' => $review->reviewerId,
                        'reviewable_type' => 'specialist',
                        'reviewable_id' => $review->specialistId,
                    ]);
                }
            }, 'reviews.id', 'id');
        });

        Schema::table('reviews', function (Blueprint $table) {
            // Keep a nonunique index for the existing booking FK before its old
            // unconditional unique index is removed.
            $table->index('bookingId', 'reviews_booking_lookup_index');
            $table->dropForeign(['bookingId']);
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedInteger('bookingId')->nullable()->change();
            $table->enum('reviewable_type', ['specialist', 'group'])->nullable(false)->change();
            $table->unsignedInteger('reviewable_id')->nullable(false)->change();
            $table->unsignedTinyInteger('rating')->nullable(false)->change();
            // A hard-deleted user cascades to bookings. Retain their reviews even
            // if that removes the original booking, rather than cascading again.
            $table->foreign('bookingId')->references('id')->on('bookings')->nullOnDelete();
            // Keep an explicit reviewer lookup index so InnoDB can enforce the
            // FK independently of the active group uniqueness index.
            $table->index('userId', 'reviews_reviewer_lookup_index');
            $table->foreign('userId')->references('id')->on('users')->nullOnDelete();
            $table->foreign('moderatedBy')->references('id')->on('users')->nullOnDelete();
            $table->index(['reviewable_type', 'reviewable_id'], 'reviews_reviewable_index');
        });

        Schema::table('reviews', function (Blueprint $table) {
            // MySQL/MariaDB and SQLite both permit multiple NULLs in a unique
            // index. Generated values therefore reserve only non-deleted reviews.
            $table->unsignedInteger('active_specialist_booking')->nullable()->virtualAs(
                "CASE WHEN deleted_at IS NULL AND reviewable_type = 'specialist' THEN bookingId ELSE NULL END"
            );
            $table->unsignedTinyInteger('active_group_marker')->nullable()->virtualAs(
                "CASE WHEN deleted_at IS NULL AND reviewable_type = 'group' THEN 1 ELSE NULL END"
            );
            $table->unique('active_specialist_booking', 'reviews_active_specialist_booking_unique');
            $table->unique(
                ['userId', 'reviewable_type', 'reviewable_id', 'active_group_marker'],
                'reviews_active_group_unique'
            );
        });

        Schema::table('reviews', function (Blueprint $table) use ($legacyUniqueIndex) {
            $table->dropUnique($legacyUniqueIndex);
        });

        $this->addValidationConstraints($driver);
    }

    public function down(): void
    {
        // The legacy schema cannot represent group reviews, multiple review rows
        // for one booking, or moderation history. Refuse a lossy rollback.
        if (DB::table('reviews')->where(function ($query) {
            $query->where('reviewable_type', '!=', 'specialist')
                ->orWhereNull('bookingId')
                ->orWhereNull('userId')
                ->orWhere('isHidden', true)
                ->orWhereNotNull('moderatedBy')
                ->orWhereNotNull('moderationReason')
                ->orWhereNotNull('moderatedAt');
        })->exists() || DB::table('reviews')->select('bookingId')
            ->groupBy('bookingId')->havingRaw('COUNT(*) > 1')->exists()) {
            throw new RuntimeException('Cannot roll back reviews without losing group, replacement, orphaned or moderation data.');
        }

        if (DB::table('reviews')
            ->leftJoin('bookings', 'bookings.id', '=', 'reviews.bookingId')
            ->where(function ($query) {
                $query->whereNull('bookings.id')
                    ->orWhereColumn('reviews.userId', '!=', 'bookings.userId')
                    ->orWhereColumn('reviews.reviewable_id', '!=', 'bookings.specialistId');
            })->exists()) {
            throw new RuntimeException('Cannot roll back reviews with reviewer or target data inconsistent with their bookings.');
        }

        $driver = DB::connection()->getDriverName();
        $this->dropValidationConstraints($driver);

        Schema::table('reviews', function (Blueprint $table) {
            $table->dropUnique('reviews_active_specialist_booking_unique');
            $table->dropUnique('reviews_active_group_unique');
            $table->dropColumn(['active_specialist_booking', 'active_group_marker']);
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->dropForeign(['bookingId']);
            $table->dropForeign(['userId']);
            $table->dropIndex('reviews_reviewer_lookup_index');
            $table->dropForeign(['moderatedBy']);
            $table->dropIndex('reviews_reviewable_index');
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedInteger('bookingId')->nullable(false)->change();
            $table->integer('rating')->nullable()->change();
            $table->foreign('bookingId')->references('id')->on('bookings')->cascadeOnDelete();
            $table->unique('bookingId', 'reviews_booking_id_unique');
            $table->dropColumn([
                'userId', 'reviewable_type', 'reviewable_id', 'isHidden',
                'moderatedBy', 'moderationReason', 'moderatedAt',
            ]);
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->dropIndex('reviews_booking_lookup_index');
        });
    }

    private function verifiedLegacyBookingIndex(): string
    {
        // The historical migration explicitly names this unique index. Confirm
        // the live schema before dropping anything; do not guess an index name.
        $expected = 'reviews_booking_id_unique';
        $indexes = collect(Schema::getIndexes('reviews'))
            ->filter(fn (array $index) => $index['unique']
                && array_map('strtolower', $index['columns']) === ['bookingid'])
            ->values();

        if ($indexes->count() !== 1 || $indexes->first()['name'] !== $expected) {
            throw new RuntimeException(
                'Unexpected legacy reviews.bookingId unique index. Expected '.$expected
                .'; found '.($indexes->pluck('name')->implode(', ') ?: 'none').'. No schema changes made.'
            );
        }

        return $indexes->first()['name'];
    }

    private function legacyReviews()
    {
        return DB::table('reviews')
            ->leftJoin('bookings', 'bookings.id', '=', 'reviews.bookingId')
            ->leftJoin('users', 'users.id', '=', 'bookings.userId')
            ->leftJoin('specialists', 'specialists.id', '=', 'bookings.specialistId')
            ->select([
                'reviews.id',
                'reviews.rating',
                'reviews.comment',
                'bookings.userId as reviewerId',
                'bookings.specialistId as specialistId',
                'users.id as existingReviewerId',
                'specialists.id as existingSpecialistId',
            ]);
    }

    private function addValidationConstraints(string $driver): void
    {
        // New reviews always require a reviewer and, for specialists, a booking.
        // On UPDATE, preserve rows orphaned by legitimate FK SET NULL actions.
        // SQLite executes update triggers during foreign-key actions; the parent
        // may already be absent by the time this trigger runs.
        $insertInvalid = "NEW.userId IS NULL
            OR (NEW.reviewable_type = 'specialist' AND NEW.bookingId IS NULL)
            OR (NEW.reviewable_type = 'group' AND NEW.bookingId IS NOT NULL)";

        $updateInvalid = "(NEW.userId IS NULL AND OLD.userId IS NOT NULL
                AND EXISTS (SELECT 1 FROM users WHERE id = OLD.userId))
            OR (NEW.reviewable_type = 'specialist' AND NEW.bookingId IS NULL
                AND (OLD.reviewable_type != 'specialist'
                    OR (OLD.bookingId IS NOT NULL
                        AND EXISTS (SELECT 1 FROM bookings WHERE id = OLD.bookingId))))
            OR (NEW.reviewable_type = 'group' AND NEW.bookingId IS NOT NULL)";

        if ($driver === 'sqlite') {
            // SQLite cannot add a table CHECK to an existing table with ALTER
            // TABLE, so mirror the database invariants using write triggers.
            foreach (['INSERT' => $insertInvalid, 'UPDATE' => $updateInvalid] as $event => $invalid) {
                $suffix = strtolower($event);
                DB::statement("CREATE TRIGGER reviews_validate_{$suffix} BEFORE {$event} ON reviews
                    WHEN typeof(NEW.rating) != 'integer'
                        OR NEW.rating NOT BETWEEN 1 AND 5
                        OR (NEW.comment IS NOT NULL AND length(NEW.comment) > 1000)
                        OR ({$invalid})
                    BEGIN SELECT RAISE(ABORT, 'Invalid review'); END");
            }

            return;
        }

        DB::statement('ALTER TABLE reviews ADD CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5)');
        DB::statement('ALTER TABLE reviews ADD CONSTRAINT reviews_comment_length CHECK (comment IS NULL OR CHAR_LENGTH(comment) <= 1000)');
        // A CHECK cannot reference MySQL columns with cascading FK actions.
        // Use triggers for new reviewer/booking links; SET NULL retains history.
        foreach (['INSERT' => $insertInvalid, 'UPDATE' => $updateInvalid] as $event => $invalid) {
            $suffix = strtolower($event);
            DB::unprepared("CREATE TRIGGER reviews_validate_target_{$suffix} BEFORE {$event} ON reviews
                FOR EACH ROW BEGIN
                    IF ({$invalid}) THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid review target or reviewer';
                    END IF;
                END");
        }
    }

    private function dropValidationConstraints(string $driver): void
    {
        if ($driver === 'sqlite') {
            DB::statement('DROP TRIGGER IF EXISTS reviews_validate_insert');
            DB::statement('DROP TRIGGER IF EXISTS reviews_validate_update');

            return;
        }

        $drop = ($driver === 'mariadb' || DB::connection()->isMaria()) ? 'DROP CONSTRAINT' : 'DROP CHECK';

        DB::statement("ALTER TABLE reviews {$drop} reviews_rating_range");
        DB::statement("ALTER TABLE reviews {$drop} reviews_comment_length");
        DB::statement('DROP TRIGGER IF EXISTS reviews_validate_target_insert');
        DB::statement('DROP TRIGGER IF EXISTS reviews_validate_target_update');
    }
};
