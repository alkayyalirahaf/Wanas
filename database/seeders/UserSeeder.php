<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use LogicException;

class UserSeeder extends Seeder
{
    public const SPECIALISTS = [
        'specialist.pending@demo.wanas.test',
        'specialist.active@demo.wanas.test',
        'specialist.rejected@demo.wanas.test',
    ];

    public const FACILITATORS = [
        'facilitator.one@demo.wanas.test',
        'facilitator.two@demo.wanas.test',
    ];

    public const MEMBERS = [
        'member.one@demo.wanas.test',
        'member.two@demo.wanas.test',
        'member.three@demo.wanas.test',
        'member.four@demo.wanas.test',
        'member.five@demo.wanas.test',
    ];

    public function run(): void
    {
        $password = Hash::make(
            (string) env('WANAS_DEMO_PASSWORD', 'WanasDemo#2026')
        );

        $users = [
            // Specialists
            [self::SPECIALISTS[0], 'د. سارة الخطيب', 'specialist', 'Pending'],
            [self::SPECIALISTS[1], 'د. ليان حداد', 'specialist', 'Active'],
            [self::SPECIALISTS[2], 'د. عمر النابلسي', 'specialist', 'Rejected'],

            // Facilitators
            [self::FACILITATORS[0], 'ميساء العلي', 'facilitator', 'Active'],
            [self::FACILITATORS[1], 'نور الزعبي', 'facilitator', 'Active'],

            // Members
            [self::MEMBERS[0], 'آدم حمدان', 'member', 'Active'],
            [self::MEMBERS[1], 'جنى عيسى', 'member', 'Active'],
            [self::MEMBERS[2], 'كريم شرف', 'member', 'Active'],
            [self::MEMBERS[3], 'تالا يوسف', 'member', 'Active'],
            [self::MEMBERS[4], 'رامي ناصر', 'member', 'Active'],
        ];

        foreach ($users as [$email, $name, $role, $status]) {
            $existingUser = User::withTrashed()
                ->where('email', $email)
                ->first();

            if ($existingUser) {
                if (
                    $existingUser->role !== $role ||
                    $existingUser->status !== $status
                ) {
                    throw new LogicException(
                        "Demo user [{$email}] has an unexpected role or status."
                    );
                }

                if ($existingUser->trashed()) {
                    $existingUser->restore();
                }

                continue;
            }

            User::create([
                'name' => $name,
                'email' => $email,
                'phoneNumber' => fake()->unique()->numerify('+96279#######'),
                'password' => $password,
                'role' => $role,
                'status' => $status,
                'email_verified_at' => now(),
                'bio' => match ($role) {
                    'specialist' => 'يقدم دعمًا مهنيًا ضمن نطاق خبرته.',
                    'facilitator' => 'أهتم بتيسير مساحة آمنة للحوار وتبادل الخبرات.',
                    default => 'أبحث عن مساحة دعم آمنة لتبادل الخبرات.',
                },
            ]);
        }
    }
}
