<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\Group;
use App\Models\User;
use Illuminate\Database\Seeder;
use LogicException;

class EventSeeder extends Seeder
{
    private const EVENTS = [
        [
            'key' => 'survivors-sharing',
            'group' => 'survivors',
            'title' => 'لقاء دعم ومشاركة التجارب بعد العلاج',
            'description' => 'مساحة آمنة يتبادل فيها الناجون من السرطان تجاربهم وما ساعدهم خلال التعافي والمتابعة، مع احترام خصوصية كل شخص. اللقاء دعم بين الأقران ولا يحل محل الرعاية الطبية.',
            'days' => 4,
            'locationType' => 'online',
            'locationDetails' => 'عبر منصة ونس',
            'coverImageUrl' => '/images/group-community.jpg',
        ],
        [
            'key' => 'survivors-stress',
            'group' => 'survivors',
            'title' => 'ورشة للتعامل مع القلق والضغط النفسي',
            'description' => 'ورشة تفاعلية لتبادل أساليب يومية بسيطة للتعامل مع القلق والضغط في رحلة التعافي، بإرشاد ميسّر المجموعة ومن دون تقديم تشخيص أو علاج.',
            'days' => 8,
            'locationType' => 'indoor',
            'locationDetails' => 'قاعة المركز المجتمعي في عمّان',
            'coverImageUrl' => '/images/event-workshop.jpg',
        ],
        [
            'key' => 'caregiver-support',
            'group' => 'caregivers',
            'title' => 'جلسة توعية ودعم لمقدمي الرعاية',
            'description' => 'لقاء لمقدمي الرعاية وأفراد العائلة لمشاركة احتياجاتهم وتجاربهم، والتحدث عن أهمية العناية بالنفس أثناء مساندة شخص عزيز.',
            'days' => 11,
            'locationType' => 'outdoor',
            'locationDetails' => 'حديقة الحسين، عمّان',
            'coverImageUrl' => '/images/about-community.jpg',
        ],
        [
            'key' => 'recovery-sharing',
            'group' => 'recovery',
            'title' => 'لقاء لمشاركة تجارب التعافي',
            'description' => 'جلسة دعم بين الأقران للحديث عن خطوات التعافي والتحديات اليومية، في مساحة تحترم الخصوصية وتشجع طلب المساندة المتخصصة عند الحاجة.',
            'days' => 14,
            'locationType' => 'indoor',
            'locationDetails' => 'مركز مجتمعي في عمّان',
            'coverImageUrl' => '/images/hero-support.jpg',
        ],
        [
            'key' => 'recovery-activity',
            'group' => 'recovery',
            'title' => 'نشاط جماعي للتواصل وتبادل الخبرات',
            'description' => 'نشاط جماعي خفيف يساعد أعضاء المجموعة على التعارف وبناء روابط داعمة، مع إتاحة مساحة اختيارية لمشاركة الخبرات.',
            'days' => 18,
            'locationType' => 'online',
            'locationDetails' => 'عبر منصة ونس',
            'coverImageUrl' => '/images/group-community.jpg',
        ],
        [
            'key' => 'fertility-support',
            'group' => 'fertility',
            'title' => 'جلسة دعم لرحلة تأخر الإنجاب وأطفال الأنابيب',
            'description' => 'لقاء داعم للأشخاص الذين يمرون بتجربة تأخر الإنجاب أو علاج أطفال الأنابيب، لتبادل المشاعر والخبرات دون أحكام أو وعود بنتائج علاجية.',
            'days' => 21,
            'locationType' => 'outdoor',
            'locationDetails' => 'حديقة عامة في عمّان',
            'coverImageUrl' => '/images/event-workshop.jpg',
        ],
    ];

    public function run(): void
    {
        foreach (self::EVENTS as $definition) {
            $groupTitle = GroupSeeder::GROUPS[$definition['group']];
            $group = Group::query()->where('title', $groupTitle)->where('status', 'Active')->first();

            if (!$group) {
                throw new LogicException("Active demo group [{$groupTitle}] is required before seeding events.");
            }

            $host = User::query()->whereKey($group->ownerId)
                ->where('role', 'facilitator')
                ->where('status', 'Active')
                ->first();

            if (!$host) {
                throw new LogicException("The owner of demo group [{$groupTitle}] must be an active facilitator.");
            }

            $start = now()->addDays($definition['days'])->setTime(17, 0);
            $this->saveFixture([
                'groupId' => $group->id,
                'hostId' => $host->id,
                'title' => $definition['title'],
                'description' => $definition['description'],
                'locationType' => $definition['locationType'],
                'locationDetails' => $definition['locationDetails'],
                'capacity' => 20,
                'startsAt' => $start,
                'endsAt' => $start->copy()->addHours(2),
                'coverImageUrl' => $definition['coverImageUrl'],
                'status' => 'Published',
            ]);
        }
    }

    private function saveFixture(array $attributes): Event
    {
        $event = Event::withTrashed()
            ->where('groupId', $attributes['groupId'])
            ->where('title', $attributes['title'])
            ->first();

        if (!$event) {
            return Event::create($attributes);
        }

        if ($event->startsAt && $event->startsAt->isFuture()) {
            $attributes['startsAt'] = $event->startsAt;
            $attributes['endsAt'] = $event->endsAt;
        }

        $event->update($attributes);

        if ($event->trashed()) {
            $event->restore();
        }

        return $event;
    }
}
