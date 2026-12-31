<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\Event;
use App\Models\EventAttendee;
use App\Models\Group;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\Specialist;
use App\Models\SpecialistSlot;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Adds a connected set of local demo records without changing existing data.
 * Existing demo accounts are reused and must already exist.
 */
class WanasDemoDataSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $users = $this->loadDemoUsers();
            $groups = $this->createGroups($users);
            $this->createMemberships($users, $groups);
            $events = $this->createEvents($groups);
            $events += $this->createSpecialistEvents($users);
            $this->createEventAttendees($users, $events);
            $this->createSpecialistBookings($users);
        });
    }

    /** @return array<string, User> */
    private function loadDemoUsers(): array
    {
        $users = [];

        foreach ([
            'facilitator.one' => ['facilitator.one@demo.wanas.test', 'facilitator'],
            'facilitator.two' => ['facilitator.two@demo.wanas.test', 'facilitator'],
            'member.one' => ['member.one@demo.wanas.test', 'member'],
            'member.two' => ['member.two@demo.wanas.test', 'member'],
            'member.three' => ['member.three@demo.wanas.test', 'member'],
            'member.four' => ['member.four@demo.wanas.test', 'member'],
            'member.five' => ['member.five@demo.wanas.test', 'member'],
            'specialist.one' => ['specialist.demo.01@demo.wanas.test', 'specialist'],
            'specialist.two' => ['specialist.demo.02@demo.wanas.test', 'specialist'],
            'specialist.three' => ['specialist.demo.03@demo.wanas.test', 'specialist'],
            'specialist.four' => ['specialist.demo.04@demo.wanas.test', 'specialist'],
            'specialist.five' => ['specialist.demo.05@demo.wanas.test', 'specialist'],
        ] as $key => [$email, $role]) {
            $user = User::query()
                ->where('email', $email)
                ->where('role', $role)
                ->where('status', 'Active')
                ->first();

            if (!$user) {
                throw new RuntimeException("Required active demo account [{$email}] was not found. No user accounts were created or changed.");
            }

            $users[$key] = $user;
        }

        foreach (['specialist.one', 'specialist.two', 'specialist.three', 'specialist.four', 'specialist.five'] as $key) {
            $specialist = Specialist::query()
                ->where('userId', $users[$key]->id)
                ->where('status', 'active')
                ->first();

            if (!$specialist) {
                throw new RuntimeException("Active Specialist profile for [{$users[$key]->email}] was not found.");
            }

            $users[$key]->setRelation('specialistProfile', $specialist);
        }

        return $users;
    }

    /** @return array<string, Group> */
    private function createGroups(array $users): array
    {
        $definitions = [
            'stress' => [
                'owner' => 'facilitator.one',
                'title' => 'مساحة الهدوء وإدارة الضغوط',
                'topic' => 'stress-management',
                'description' => 'مجموعة للتدرّب على ملاحظة الضغوط اليومية ومشاركة طرق بسيطة للراحة وتنظيم الوقت. يتبادل الأعضاء الخبرة باحترام، ولا تُعد المجموعة بديلاً عن الدعم المهني عند الحاجة.',
                'coverImageUrl' => '/images/demo-group-stress-management.jpg',
                'isPrivate' => false,
                'status' => 'Active',
            ],
            'communication' => [
                'owner' => 'facilitator.two',
                'title' => 'تواصل بثقة',
                'topic' => 'communication-skills',
                'description' => 'مساحة خاصة لتبادل أفكار عملية حول الإصغاء والتعبير عن الاحتياجات ووضع الحدود في العلاقات، مع الحفاظ على خصوصية الأعضاء واحترام اختلاف تجاربهم.',
                'coverImageUrl' => '/images/demo-group-communication-skills.jpg',
                'isPrivate' => true,
                'status' => 'Active',
            ],
            'balance' => [
                'owner' => 'facilitator.one',
                'title' => 'حياة متوازنة',
                'topic' => 'work-life-balance',
                'description' => 'مجموعة لمشاركة التجارب حول التوازن بين العمل والراحة والعلاقات. يناقش الأعضاء أفكاراً واقعية للعناية بالنفس وإدارة الأولويات من دون أحكام أو وصفات جاهزة.',
                'coverImageUrl' => '/images/demo-group-work-life-balance.jpg',
                'isPrivate' => false,
                'status' => 'Active',
            ],
            'reading' => [
                'owner' => 'facilitator.two',
                'title' => 'رفقة القراءة والتأمل',
                'topic' => 'reading-mindfulness',
                'description' => 'لقاءات هادئة للقراءة والتأمل ومشاركة الأفكار التي تتركها النصوص فينا. يختار الأعضاء ما يناسبهم من المشاركة ويحترمون اختلاف الآراء والوتيرة الشخصية.',
                'coverImageUrl' => '/images/demo-group-reading-mindfulness.jpg',
                'isPrivate' => false,
                'status' => 'Active',
            ],
            'peer-support' => [
                'owner' => 'facilitator.one',
                'title' => 'سند وتبادل خبرات',
                'topic' => 'peer-support',
                'description' => 'مجموعة مؤرشفة للاحتفاظ بسجل مساحة دعم سابقة. يمكن للميسر والأعضاء مراجعة معلوماتها وعضوياتها السابقة من لوحة الإدارة.',
                'coverImageUrl' => '/images/demo-group-peer-support.jpg',
                'isPrivate' => true,
                'status' => 'Archived',
            ],
        ];

        $groups = [];

        foreach ($definitions as $key => $definition) {
            $owner = $users[$definition['owner']];
            $attributes = [
                'ownerId' => $owner->id,
                'title' => $definition['title'],
                'topic' => $definition['topic'],
                'description' => $definition['description'],
                'coverImageUrl' => $definition['coverImageUrl'],
                'isPrivate' => $definition['isPrivate'],
                'status' => $definition['status'],
            ];

            $group = Group::withTrashed()
                ->where('ownerId', $owner->id)
                ->where('title', $definition['title'])
                ->first();

            if ($group) {
                $this->assertSameAttributes($group, $attributes, "Group [{$definition['title']}]");

                if ($group->trashed()) {
                    throw new RuntimeException("Demo group [{$definition['title']}] is soft deleted. It was not restored or changed.");
                }
            } else {
                $group = Group::create($attributes);
            }

            $groups[$key] = $group;
        }

        return $groups;
    }

    private function createMemberships(array $users, array $groups): void
    {
        $definitions = [
            ['member.one', 'stress', 'Active'],
            ['member.two', 'stress', 'Active'],
            ['member.three', 'communication', 'Active'],
            ['member.four', 'communication', 'Pending'],
            ['member.five', 'communication', 'Rejected'],
            ['member.four', 'balance', 'Active'],
            ['member.one', 'reading', 'Active'],
            ['member.five', 'reading', 'Active'],
            ['member.two', 'peer-support', 'Left'],
        ];

        foreach ($definitions as [$memberKey, $groupKey, $status]) {
            $member = $users[$memberKey];
            $group = $groups[$groupKey];
            $membershipDate = in_array($status, ['Active', 'Left'], true)
                ? '2026-11-01 12:00:00'
                : null;
            $requestMessage = in_array($status, ['Pending', 'Rejected'], true)
                ? 'أرغب بالانضمام للتواصل وتبادل الخبرات مع احترام خصوصية أعضاء المجموعة.'
                : null;
            $attributes = [
                'userId' => $member->id,
                'groupId' => $group->id,
                'status' => $status,
                'requestMessage' => $requestMessage,
                'joinedAt' => $membershipDate,
            ];

            $membership = Membership::query()
                ->where('userId', $member->id)
                ->where('groupId', $group->id)
                ->first();

            if ($membership) {
                $this->assertSameAttributes($membership, $attributes, "Membership for [{$member->email}] in [{$group->title}]");

                continue;
            }

            Membership::create($attributes);
        }
    }

    /** @return array<string, Event> */
    private function createEvents(array $groups): array
    {
        $definitions = [
            'support-circle' => [
                'group' => 'stress',
                'title' => 'دائرة حوار ومشاركة داعمة',
                'description' => 'لقاء بين أعضاء المجموعة لمشاركة ما يساعدهم على التعامل مع الضغوط اليومية، مع إتاحة مساحة للإصغاء والمشاركة الاختيارية.',
                'locationType' => 'indoor',
                'locationDetails' => 'قاعة وَنَس المجتمعية، عمّان',
                'capacity' => 18,
                'startsAt' => '2027-01-18 17:00:00',
                'endsAt' => '2027-01-18 18:30:00',
                'coverImageUrl' => '/images/group-community.jpg',
                'status' => 'Published',
            ],
            'meditation' => [
                'group' => 'stress',
                'title' => 'ورشة تنفّس وتأمل لإدارة التوتر',
                'description' => 'ورشة عملية للتعرّف على تمارين تنفس وتأمل بسيطة يمكن تجربتها في الحياة اليومية. النشاط تعليمي داعم ولا يقدم تشخيصاً أو علاجاً.',
                'locationType' => 'outdoor',
                'locationDetails' => 'حديقة الحسين، عمّان',
                'capacity' => 16,
                'startsAt' => '2027-01-21 10:00:00',
                'endsAt' => '2027-01-21 11:30:00',
                'coverImageUrl' => '/images/demo-event-meditation-workshop.jpg',
                'status' => 'Published',
            ],
            'communication' => [
                'group' => 'communication',
                'title' => 'ورشة مهارات التواصل والإصغاء',
                'description' => 'لقاء تدريبي للتدرّب على الإصغاء الفعال والتعبير الواضح عن الاحتياجات ضمن أنشطة جماعية قصيرة.',
                'locationType' => 'online',
                'locationDetails' => 'عبر منصة وَنَس',
                'capacity' => 20,
                'startsAt' => '2027-01-24 17:00:00',
                'endsAt' => '2027-01-24 18:30:00',
                'coverImageUrl' => '/images/demo-event-communication-workshop.jpg',
                'status' => 'Draft',
            ],
            'caregiving' => [
                'group' => 'communication',
                'title' => 'لقاء دعم لمقدمي الرعاية',
                'description' => 'جلسة لأعضاء المجموعة لتبادل طرق التواصل مع العائلة والاهتمام بالنفس أثناء تقديم الرعاية.',
                'locationType' => 'indoor',
                'locationDetails' => 'مركز مجتمعي، عمّان',
                'capacity' => 12,
                'startsAt' => '2027-01-27 16:00:00',
                'endsAt' => '2027-01-27 17:30:00',
                'coverImageUrl' => '/images/about-community.jpg',
                'status' => 'Published',
            ],
            'reading' => [
                'group' => 'reading',
                'title' => 'جلسة قراءة هادئة وتأمل',
                'description' => 'وقت مخصص لقراءة مقطع قصير والتأمل في معانيه، مع مشاركة اختيارية للأفكار والانطباعات.',
                'locationType' => 'indoor',
                'locationDetails' => 'مكتبة مجتمعية في عمّان',
                'capacity' => 14,
                'startsAt' => '2027-01-29 17:00:00',
                'endsAt' => '2027-01-29 18:00:00',
                'coverImageUrl' => '/images/demo-event-reading-gathering.jpg',
                'status' => 'Published',
            ],
            'balance' => [
                'group' => 'balance',
                'title' => 'جلسة إدارة التوتر والاسترخاء',
                'description' => 'فعالية أُلغيت قبل موعدها؛ تبقى في السجل لعرض حالات الفعاليات وسير إدارتها.',
                'locationType' => 'online',
                'locationDetails' => 'عبر منصة وَنَس',
                'capacity' => 16,
                'startsAt' => '2026-12-10 17:00:00',
                'endsAt' => '2026-12-10 18:00:00',
                'coverImageUrl' => '/images/demo-event-stress-management.jpg',
                'status' => 'Canceled',
            ],
        ];

        $events = [];

        foreach ($definitions as $key => $definition) {
            $group = $groups[$definition['group']];
            $attributes = [
                'groupId' => $group->id,
                'hostId' => $group->ownerId,
                'title' => $definition['title'],
                'description' => $definition['description'],
                'locationType' => $definition['locationType'],
                'locationDetails' => $definition['locationDetails'],
                'capacity' => $definition['capacity'],
                'startsAt' => $definition['startsAt'],
                'endsAt' => $definition['endsAt'],
                'coverImageUrl' => $definition['coverImageUrl'],
                'status' => $definition['status'],
            ];

            $event = Event::withTrashed()
                ->where('hostId', $group->ownerId)
                ->where('groupId', $group->id)
                ->where('title', $definition['title'])
                ->first();

            if ($event) {
                $this->assertSameAttributes($event, $attributes, "Event [{$definition['title']}]");

                if ($event->trashed()) {
                    throw new RuntimeException("Demo event [{$definition['title']}] is soft deleted. It was not restored or changed.");
                }
            } else {
                $event = Event::create($attributes);
            }

            $events[$key] = $event;
        }

        return $events;
    }

    /** @return array<string, Event> */
    private function createSpecialistEvents(array $users): array
    {
        $definitions = [
            'specialist-communication' => [
                'host' => 'specialist.one',
                'title' => 'ورشة التواصل بثقة في الحياة اليومية',
                'description' => 'لقاء تثقيفي لمشاركة مواقف عملية حول التعبير عن الاحتياجات والإصغاء ووضع حدود واضحة في التواصل.',
                'locationType' => 'online',
                'locationDetails' => 'عبر منصة وَنَس',
                'capacity' => 16,
                'startsAt' => '2027-02-10 17:00:00',
                'endsAt' => '2027-02-10 18:30:00',
                'coverImageUrl' => '/images/demo-specialist-event-confidence.jpg',
                'status' => 'Published',
            ],
            'specialist-reading' => [
                'host' => 'specialist.two',
                'title' => 'لقاء قراءة وتأمل للعناية بالنفس',
                'description' => 'مسودة لقاء هادئ يجمع القراءة والتأمل ومشاركة الأفكار التي تدعم العناية بالنفس.',
                'locationType' => 'indoor',
                'locationDetails' => 'مساحة مجتمعية في الزرقاء',
                'capacity' => 12,
                'startsAt' => '2027-02-17 17:00:00',
                'endsAt' => '2027-02-17 18:00:00',
                'coverImageUrl' => '/images/demo-specialist-event-reading.jpg',
                'status' => 'Draft',
            ],
        ];

        $events = [];

        foreach ($definitions as $key => $definition) {
            $host = $users[$definition['host']];
            $attributes = [
                'groupId' => null,
                'hostId' => $host->id,
                'title' => $definition['title'],
                'description' => $definition['description'],
                'locationType' => $definition['locationType'],
                'locationDetails' => $definition['locationDetails'],
                'capacity' => $definition['capacity'],
                'startsAt' => $definition['startsAt'],
                'endsAt' => $definition['endsAt'],
                'coverImageUrl' => $definition['coverImageUrl'],
                'status' => $definition['status'],
            ];

            $event = Event::withTrashed()
                ->where('hostId', $host->id)
                ->whereNull('groupId')
                ->where('title', $definition['title'])
                ->first();

            if ($event) {
                $this->assertSameAttributes($event, $attributes, "Specialist event [{$definition['title']}]");

                if ($event->trashed()) {
                    throw new RuntimeException("Specialist event [{$definition['title']}] is soft deleted. It was not restored or changed.");
                }
            } else {
                $event = Event::create($attributes);
            }

            $events[$key] = $event;
        }

        return $events;
    }

    private function createEventAttendees(array $users, array $events): void
    {
        $definitions = [
            ['support-circle', 'member.one'],
            ['support-circle', 'member.two'],
            ['meditation', 'member.one'],
            ['meditation', 'member.two'],
            ['caregiving', 'member.three'],
            ['reading', 'member.one'],
            ['reading', 'member.five'],
            ['specialist-communication', 'member.one'],
            ['specialist-communication', 'member.two'],
        ];

        foreach ($definitions as [$eventKey, $memberKey]) {
            $event = $events[$eventKey];
            $member = $users[$memberKey];
            $joinedAt = '2026-12-01 12:00:00';
            $attendee = EventAttendee::query()
                ->where('eventId', $event->id)
                ->where('userId', $member->id)
                ->first();

            if ($attendee) {
                $existingJoinedAt = $attendee->joinedAt?->format('Y-m-d H:i:s');

                if ($existingJoinedAt !== $joinedAt) {
                    throw new RuntimeException("Existing attendee record for [{$member->email}] at [{$event->title}] differs from the demo fixture. It was not changed.");
                }

                continue;
            }

            if ($event->status !== 'Published' || $event->startsAt->isPast()) {
                throw new RuntimeException("Attendee fixtures require an upcoming Published event [{$event->title}].");
            }

            if ($event->group?->isPrivate) {
                $activeMembership = Membership::query()
                    ->where('groupId', $event->groupId)
                    ->where('userId', $member->id)
                    ->where('status', 'Active')
                    ->exists();

                if (!$activeMembership) {
                    throw new RuntimeException("Private event attendee [{$member->email}] must have an Active group membership.");
                }
            }

            if ($event->attendees()->count() >= $event->capacity) {
                throw new RuntimeException("Event [{$event->title}] has no remaining capacity for its demo attendees.");
            }

            EventAttendee::create([
                'eventId' => $event->id,
                'userId' => $member->id,
                'joinedAt' => $joinedAt,
            ]);
        }
    }

    private function createSpecialistBookings(array $users): void
    {
        $cases = [
            ['specialist' => 'specialist.one', 'member' => 'member.one', 'start' => '2026-12-10 16:00:00', 'end' => '2026-12-10 17:00:00', 'bookingStatus' => 'Completed', 'paymentStatus' => 'succeeded'],
            ['specialist' => 'specialist.two', 'member' => 'member.two', 'start' => '2027-01-14 10:00:00', 'end' => '2027-01-14 11:00:00', 'bookingStatus' => 'Confirmed', 'paymentStatus' => 'succeeded'],
            ['specialist' => 'specialist.three', 'member' => 'member.three', 'start' => '2027-01-16 11:00:00', 'end' => '2027-01-16 12:00:00', 'bookingStatus' => 'Confirmed', 'paymentStatus' => 'pending'],
            ['specialist' => 'specialist.four', 'member' => 'member.four', 'start' => '2027-01-18 14:00:00', 'end' => '2027-01-18 15:00:00', 'bookingStatus' => 'Canceled', 'paymentStatus' => 'refunded'],
            ['specialist' => 'specialist.five', 'member' => 'member.five', 'start' => '2027-01-20 16:00:00', 'end' => '2027-01-20 17:00:00', 'bookingStatus' => 'Canceled', 'paymentStatus' => 'failed'],
        ];

        foreach ($cases as $case) {
            $specialistUser = $users[$case['specialist']];
            /** @var Specialist $specialist */
            $specialist = $specialistUser->getRelation('specialistProfile');
            $member = $users[$case['member']];
            $slot = $this->ensureSlot($specialist, $case);
            $booking = $this->ensureBooking($specialist, $member, $slot, $case);
            $this->ensurePayment($booking, $case['paymentStatus']);
        }
    }

    private function ensureSlot(Specialist $specialist, array $case): SpecialistSlot
    {
        $slot = SpecialistSlot::withTrashed()
            ->where('specialistId', $specialist->id)
            ->where('startTime', $case['start'])
            ->first();
        $isBooked = in_array($case['bookingStatus'], ['Confirmed', 'Completed'], true);
        $attributes = [
            'specialistId' => $specialist->id,
            'startTime' => $case['start'],
            'endTime' => $case['end'],
            'isBooked' => $isBooked,
        ];

        if ($slot) {
            $this->assertSameAttributes($slot, $attributes, "Specialist slot [{$case['start']}]");

            if ($slot->trashed()) {
                throw new RuntimeException("Specialist slot [{$case['start']}] is soft deleted. It was not restored or changed.");
            }

            return $slot;
        }

        return SpecialistSlot::create($attributes);
    }

    private function ensureBooking(Specialist $specialist, User $member, SpecialistSlot $slot, array $case): Booking
    {
        $amountCents = (int) round(((float) $specialist->price) * 100, 0, PHP_ROUND_HALF_UP);
        $commissionCents = intdiv(($amountCents * 15) + 50, 100);
        $amount = number_format($amountCents / 100, 2, '.', '');
        $commission = number_format($commissionCents / 100, 2, '.', '');
        $providerAmount = number_format(($amountCents - $commissionCents) / 100, 2, '.', '');

        $attributes = [
            'userId' => $member->id,
            'specialistId' => $specialist->id,
            'slotId' => $slot->id,
            'startsAt' => $slot->startTime,
            'endsAt' => $slot->endTime,
            'amount' => $amount,
            'platformCommission' => $commission,
            'providerAmount' => $providerAmount,
            'status' => $case['bookingStatus'],
            'canceledBy' => $case['bookingStatus'] === 'Canceled' ? 'Member' : null,
            'cancellationReason' => $case['bookingStatus'] === 'Canceled' ? 'سجل إلغاء تجريبي للتأكد من عرض حالة الحجز.' : null,
            'canceledAt' => $case['bookingStatus'] === 'Canceled' ? '2026-12-01 12:00:00' : null,
        ];

        $booking = Booking::query()
            ->where('userId', $member->id)
            ->where('specialistId', $specialist->id)
            ->where('slotId', $slot->id)
            ->first();

        if ($booking) {
            $this->assertSameAttributes($booking, $attributes, "Booking for [{$member->email}]");

            return $booking;
        }

        return Booking::create($attributes);
    }

    private function ensurePayment(Booking $booking, string $status): void
    {
        $amount = number_format((int) round(((float) $booking->amount) * 100) / 100, 2, '.', '');
        $platformFee = number_format((int) round(((float) $booking->platformCommission) * 100) / 100, 2, '.', '');
        $attributes = [
            'bookingId' => $booking->id,
            'stripePaymentIntentId' => null,
            'amount' => $amount,
            'platformFee' => $platformFee,
            'status' => $status,
            'refundStatus' => $status === 'refunded' ? 'succeeded' : null,
            'refundedAt' => $status === 'refunded' ? '2026-12-02 12:00:00' : null,
            'stripeRefundId' => null,
            'expiresAt' => null,
        ];
        $payments = Payment::query()->where('bookingId', $booking->id)->get();

        if ($payments->count() > 1) {
            throw new RuntimeException("Multiple payments exist for demo booking [{$booking->id}]; the fixture is ambiguous. No payment was changed.");
        }

        if ($payments->isNotEmpty()) {
            $this->assertSameAttributes($payments->first(), $attributes, "Payment for demo booking [{$booking->id}]");

            return;
        }

        Payment::create($attributes);
    }

    private function assertSameAttributes(object $model, array $expected, string $label): void
    {
        foreach ($expected as $field => $value) {
            $actual = $model->{$field};

            if (in_array($field, ['startsAt', 'endsAt', 'canceledAt', 'joinedAt', 'refundedAt'], true) && $actual instanceof \DateTimeInterface) {
                $actual = $actual->format('Y-m-d H:i:s');
            }

            if ($field === 'isPrivate' || $field === 'isBooked') {
                $actual = (bool) $actual;
                $value = (bool) $value;
            } elseif (in_array($field, ['amount', 'platformCommission', 'providerAmount', 'platformFee'], true)) {
                $actual = number_format((float) $actual, 2, '.', '');
                $value = number_format((float) $value, 2, '.', '');
            }

            if ($actual != $value) {
                throw new RuntimeException("{$label} has an existing [{$field}] value that differs from the demo fixture. No existing data was changed.");
            }
        }
    }
}
