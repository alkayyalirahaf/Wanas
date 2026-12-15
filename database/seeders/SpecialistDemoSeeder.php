<?php

namespace Database\Seeders;

use App\Models\Specialist;
use App\Models\SpecialistSlot;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use LogicException;

class SpecialistDemoSeeder extends Seeder
{
    private const SPECIALISTS = [
        [
            'email' => 'specialist.demo.01@demo.wanas.test',
            'name' => 'د. سارة ناصر',
            'phoneNumber' => '+962790000101',
            'specialty' => 'الإرشاد النفسي والتعامل مع القلق',
            'bio' => 'أقدم مساحة مهنية للإصغاء ومساندة الأشخاص في فهم القلق والضغوط اليومية، وبناء خطوات عملية تناسب ظروفهم. الجلسات لا تغني عن الرعاية الطبية عند الحاجة.',
            'price' => 65.00,
            'city' => 'عمّان',
            'address' => 'الشميساني، عمّان',
        ],
        [
            'email' => 'specialist.demo.02@demo.wanas.test',
            'name' => 'د. ليث العجارمة',
            'phoneNumber' => '+962790000102',
            'specialty' => 'العلاج والإرشاد الأسري',
            'bio' => 'أساند الأفراد والعائلات في تحسين التواصل والتعامل مع التغيرات والخلافات الأسرية، ضمن بيئة مهنية تحترم احتياجات كل فرد.',
            'price' => 75.00,
            'city' => 'الزرقاء',
            'address' => 'وسط البلد، الزرقاء',
        ],
        [
            'email' => 'specialist.demo.03@demo.wanas.test',
            'name' => 'د. مريم حداد',
            'phoneNumber' => '+962790000103',
            'specialty' => 'دعم الفقد والتعافي من الصدمات',
            'bio' => 'أوفر جلسات داعمة للأشخاص الذين يمرون بالفقد أو آثار التجارب الصعبة، مع احترام وتيرة كل شخص وحدوده وتاريخه.',
            'price' => 60.00,
            'city' => 'إربد',
            'address' => 'شارع الجامعة، إربد',
        ],
        [
            'email' => 'specialist.demo.04@demo.wanas.test',
            'name' => 'د. رنا الخطيب',
            'phoneNumber' => '+962790000104',
            'specialty' => 'الدعم النفسي في رحلة الخصوبة',
            'bio' => 'أساند الأشخاص والأزواج خلال تحديات الخصوبة وعلاجات أطفال الأنابيب، وأساعدهم على التعبير عن مشاعرهم والتعامل مع الضغوط المصاحبة للرحلة.',
            'price' => 70.00,
            'city' => 'عمّان',
            'address' => 'خلدا، عمّان',
        ],
        [
            'email' => 'specialist.demo.05@demo.wanas.test',
            'name' => 'د. سامر قطيش',
            'phoneNumber' => '+962790000105',
            'specialty' => 'الإرشاد ودعم التعافي من الإدمان',
            'bio' => 'أقدم دعماً مهنياً للأشخاص في رحلة التعافي، مع التركيز على تعزيز الاستمرارية والتعامل مع التحديات بالتعاون مع شبكة الرعاية المناسبة.',
            'price' => 65.00,
            'city' => 'عمّان',
            'address' => 'جبل عمّان، عمّان',
        ],
    ];

    private const PREFERRED_SCHEDULE = [
        [1, 9], [2, 17], [3, 10], [4, 18], [5, 11],
        [7, 9], [8, 16], [10, 10], [12, 17], [14, 11],
    ];

    public function run(): void
    {
        foreach (self::SPECIALISTS as $definition) {
            $user = $this->findOrCreateUser($definition);
            $specialist = $this->findOrCreateSpecialist($user, $definition);
            $this->ensureAvailableSlots($specialist);
        }
    }

    private function findOrCreateUser(array $definition): User
    {
        $user = User::withTrashed()->where('email', $definition['email'])->first();

        if ($user) {
            $expected = [
                'name' => $definition['name'],
                'phoneNumber' => $definition['phoneNumber'],
                'role' => 'specialist',
                'status' => 'Active',
            ];

            foreach ($expected as $field => $value) {
                if ($user->{$field} !== $value) {
                    throw new LogicException("Existing demo user [{$definition['email']}] has unexpected {$field}; no existing record was changed.");
                }
            }

            if ($user->trashed()) {
                throw new LogicException("Demo user [{$definition['email']}] is soft deleted; no existing record was restored or changed.");
            }

            return $user;
        }

        return User::create([
            'name' => $definition['name'],
            'email' => $definition['email'],
            'phoneNumber' => $definition['phoneNumber'],
            'password' => Hash::make((string) env('WANAS_DEMO_PASSWORD', 'WanasDemo#2026')),
            'role' => 'specialist',
            'status' => 'Active',
            'profileImageUrl' => '/images/hero-support.jpg',
            'bio' => $definition['bio'],
        ]);
    }

    private function findOrCreateSpecialist(User $user, array $definition): Specialist
    {
        $specialist = Specialist::where('userId', $user->id)->first();
        $expected = [
            'specialty' => $definition['specialty'],
            'bio' => $definition['bio'],
            'price' => number_format($definition['price'], 2, '.', ''),
            'city' => $definition['city'],
            'address' => $definition['address'],
            'status' => 'active',
        ];

        if ($specialist) {
            foreach ($expected as $field => $value) {
                if ((string) $specialist->{$field} !== (string) $value) {
                    throw new LogicException("Existing specialist profile for [{$user->email}] has unexpected {$field}; no existing record was changed.");
                }
            }

            return $specialist;
        }

        return Specialist::create([
            'userId' => $user->id,
            ...$expected,
        ]);
    }

    private function ensureAvailableSlots(Specialist $specialist): void
    {
        $createdOrAvailable = 0;

        foreach ($this->slotCandidates() as [$day, $hour]) {
            if ($createdOrAvailable >= 10) {
                break;
            }

            $start = now()->startOfDay()->addDays($day)->setTime($hour, 0);
            $end = $start->copy()->addHour();

            $existing = SpecialistSlot::withTrashed()
                ->where('specialistId', $specialist->id)
                ->where('startTime', $start->format('Y-m-d H:i:s'))
                ->first();

            if ($existing) {
                if (!$existing->trashed() && !$existing->isBooked && $existing->endTime->equalTo($end) && $existing->startTime->isFuture()) {
                    $createdOrAvailable++;
                }

                continue;
            }

            SpecialistSlot::create([
                'specialistId' => $specialist->id,
                'startTime' => $start,
                'endTime' => $end,
                'isBooked' => false,
            ]);

            $createdOrAvailable++;
        }

        if ($createdOrAvailable < 10) {
            throw new LogicException("Could not ensure 10 available future slots for specialist [{$specialist->id}] without changing existing slots.");
        }
    }

    private function slotCandidates(): array
    {
        $candidates = self::PREFERRED_SCHEDULE;
        $preferredKeys = array_fill_keys(array_map(fn (array $item) => implode('-', $item), $candidates), true);

        for ($day = 1; $day <= 14; $day++) {
            foreach ([9, 11, 14, 16, 18] as $hour) {
                if (!isset($preferredKeys["{$day}-{$hour}"])) {
                    $candidates[] = [$day, $hour];
                }
            }
        }

        return $candidates;
    }
}
