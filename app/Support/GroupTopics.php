<?php

namespace App\Support;

class GroupTopics
{
    private const LABELS = [
        'cancer-survivors' => 'التعافي من السرطان الناجون سرطان',
        'cancer-caregivers' => 'مقدمو رعاية مرضى السرطان أهالي مرضى سرطان',
        'fertility-ivf' => 'الخصوبة وأطفال الأنابيب علاج الخصوبة',
        'addiction-recovery' => 'التعافي من الإدمان علاج الإدمان',
    ];

    private static function words(string $text): array
    {
        $text = mb_strtolower(ArabicSearch::normalize($text), 'UTF-8');
        $text = str_replace(['ـ', 'ة', 'ى', 'ٱ'], ['', 'ه', 'ي', 'ا'], $text);
        $words = preg_split('/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY);

        return array_map(fn ($word) => mb_strlen($word) > 3 && str_starts_with($word, 'ال') ? mb_substr($word, 2) : $word, $words ?: []);
    }

    public static function matching(string $search): array
    {
        $words = self::words($search);
        if (!$words) {
            return [];
        }

        $matches = [];
        foreach (self::LABELS as $key => $label) {
            $haystack = implode(' ', self::words($key . ' ' . $label));
            if (collect($words)->every(fn ($word) => str_contains($haystack, $word))) {
                $matches[] = $key;
            }
        }

        return $matches;
    }
}
