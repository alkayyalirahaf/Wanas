<?php

namespace Database\Seeders;

use App\Models\Group;
use App\Models\User;
use Illuminate\Database\Seeder;

class GroupSeeder extends Seeder
{
    public const GROUPS = [
        'survivors' => 'مساحة تعافي',
        'caregivers' => 'سند الرعاية',
        'fertility' => 'رحلة أمل',
        'recovery' => 'خطوة جديدة',
    ];

    public function run(): void
    {
        $definitions = [
            ['key' => 'survivors', 'owner' => UserSeeder::FACILITATORS[0], 'topic' => 'cancer-survivors', 'private' => false, 'status' => 'Active', 'image' => '/images/group-community.jpg'],
            ['key' => 'caregivers', 'owner' => UserSeeder::FACILITATORS[1], 'topic' => 'cancer-caregivers', 'private' => true, 'status' => 'Active', 'image' => '/images/about-community.jpg'],
            ['key' => 'fertility', 'owner' => UserSeeder::FACILITATORS[0], 'topic' => 'fertility-ivf', 'private' => false, 'status' => 'Active', 'image' => '/images/hero-support.jpg'],
            ['key' => 'recovery', 'owner' => UserSeeder::FACILITATORS[1], 'topic' => 'addiction-recovery', 'private' => true, 'status' => 'Active', 'image' => '/images/event-workshop.jpg'],
        ];

        foreach ($definitions as $definition) {
            $owner = User::query()->where('email', $definition['owner'])->where('role', 'facilitator')->where('status', 'Active')->firstOrFail();
            $title = self::GROUPS[$definition['key']];
            $group = Group::withTrashed()->where('ownerId', $owner->id)->where('title', $title)->first();

            if (! $group) {
                $group = Group::create([
                    'ownerId' => $owner->id,
                    'title' => $title,
                    'topic' => $definition['topic'],
                    'description' => $this->description($definition['key']),
                    'coverImageUrl' => $definition['image'],
                    'isPrivate' => $definition['private'],
                    'status' => $definition['status'],
                ]);
            } else {
                // Update only this seeder's uniquely identified demo group.
                $group->update([
                    'topic' => $definition['topic'],
                    'description' => $this->description($definition['key']),
                    'coverImageUrl' => $definition['image'],
                    'isPrivate' => $definition['private'],
                    'status' => $definition['status'],
                ]);
                if ($group->trashed()) {
                    $group->restore();
                }
            }
        }
    }

    private function description(string $key): string
    {
        return match ($key) {
            'survivors' => 'مجتمع داعم للناجين من السرطان بعد انتهاء العلاج أو خلال مراحل المتابعة. يتيح للأعضاء مشاركة تجاربهم اليومية، وتبادل ما ساعدهم على التكيّف، وتقديم التشجيع لبعضهم في مساحة تحترم اختلاف كل رحلة وتكمل الرعاية الطبية المتخصصة.',
            'caregivers' => 'مساحة خاصة لأفراد العائلة ومقدمي الرعاية الذين يساندون أشخاصاً يواجهون تحديات صحية. يتبادل الأعضاء الخبرات العملية وطرق الاهتمام بأنفسهم أثناء الرعاية، مع احترام خصوصية العائلات وعدم اعتبار المجموعة بديلاً عن الدعم المهني.',
            'fertility' => 'مجتمع للأشخاص الذين يمرون برحلة الخصوبة أو علاج أطفال الأنابيب. يمكن للأعضاء الحديث عن مشاعرهم وتجاربهم، ومساندة بعضهم في المراحل المختلفة، من دون أحكام أو وعود بنتائج علاجية.',
            default => 'مجتمع خاص للأشخاص في رحلة التعافي من الإدمان، يوفّر مساحة للتشجيع المتبادل ومشاركة الخطوات التي تساعد على الاستمرار. يحافظ الأعضاء على الخصوصية ويدعمون التعافي إلى جانب الرعاية المتخصصة.',
        };
    }
}
