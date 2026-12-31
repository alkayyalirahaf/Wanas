<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

class ArabicSearch
{
    /**
     * Arabic combining marks, shared by PHP and SQL normalization.
     */
    private static function marks(): array
    {
        static $marks = null;

        if ($marks !== null) {
            return $marks;
        }

        $marks = [];
        $ranges = [
            [0x0600, 0x06FF],
            [0x0750, 0x077F],
            [0x0870, 0x08FF],
            [0x10EC0, 0x10EFF],
        ];

        foreach ($ranges as [$start, $end]) {
            for ($code = $start; $code <= $end; $code++) {
                $character = mb_chr($code, 'UTF-8');

                if (preg_match('/\p{M}/u', $character)) {
                    $marks[] = $character;
                }
            }
        }

        return $marks;
    }

    public static function normalize(string $text): string
    {
        $text = str_replace(['أ', 'إ', 'آ'], 'ا', $text);

        return str_replace(self::marks(), '', $text);
    }

    /**
     * Build a LIKE comparison for a trusted, application-defined column name.
     * The search value is always passed as a SQL binding.
     */
    public static function contains(string $column, string $text): array
    {
        $expression = "REPLACE(REPLACE(REPLACE($column, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا')";
        $bindings = [];

        if (DB::connection()->getDriverName() === 'sqlite') {
            // SQLite does not provide REGEXP_REPLACE by default.
            foreach (self::marks() as $mark) {
                $expression = "REPLACE($expression, '$mark', '')";
            }
        } else {
            $expression = "REGEXP_REPLACE($expression, ?, '')";
            $bindings[] = '[' . implode('', self::marks()) . ']';
        }

        $bindings[] = '%' . self::normalize($text) . '%';

        return ["$expression LIKE ?", $bindings];
    }

    /** Match specialty words independently, including common Arabic spelling variants. */
    public static function specialtyContains(string $column, string $text): array
    {
        $text = mb_strtolower(self::normalize($text), 'UTF-8');
        $text = str_replace(['ـ', 'ة', 'ى', 'ٱ'], ['', 'ه', 'ي', 'ا'], $text);
        $words = preg_split('/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY);

        if (!$words) {
            return ['1 = 0', []];
        }

        $expression = "LOWER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE($column, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ـ', ''), 'ة', 'ه'), 'ى', 'ي'), 'ٱ', 'ا'))";
        $bindings = [];

        if (DB::connection()->getDriverName() === 'sqlite') {
            foreach (self::marks() as $mark) {
                $expression = "REPLACE($expression, '$mark', '')";
            }
        } else {
            $expression = "REGEXP_REPLACE($expression, ?, '')";
        }

        $clauses = [];
        foreach (array_unique($words) as $word) {
            if (mb_strlen($word) > 3 && str_starts_with($word, 'ال')) {
                $word = mb_substr($word, 2);
            }

            $clauses[] = "$expression LIKE ?";
            if (DB::connection()->getDriverName() !== 'sqlite') {
                $bindings[] = '[' . implode('', self::marks()) . ']';
            }
            $bindings[] = '%' . $word . '%';
        }

        return ['(' . implode(' AND ', $clauses) . ')', $bindings];
    }
}
