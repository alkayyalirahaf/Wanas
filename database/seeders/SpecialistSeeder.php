<?php

namespace Database\Seeders;

use App\Models\Specialist;
use App\Models\User;
use App\Models\VerificationDocument;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use LogicException;

class SpecialistSeeder extends Seeder
{
    public function run(): void
    {
        $specialists = [
            [
                'email' => UserSeeder::SPECIALISTS[0],
                'specialty' => 'الإرشاد النفسي الداعم',
                'status' => 'pending',
            ],
            [
                'email' => UserSeeder::SPECIALISTS[1],
                'specialty' => 'العلاج الأسري',
                'status' => 'active',
            ],
            [
                'email' => UserSeeder::SPECIALISTS[2],
                'specialty' => 'دعم الصدمات والتعافي',
                'status' => 'rejected',
            ],
        ];

        foreach ($specialists as $data) {
            $user = User::where('email', $data['email'])
                ->where('role', 'specialist')
                ->firstOrFail();

            $specialist = Specialist::firstOrCreate(
                ['userId' => $user->id],
                [
                    'specialty' => $data['specialty'],
                    'bio' => 'يقدم دعمًا مهنيًا ضمن نطاق خبرته.',
                    'price' => 65.00,
                    'status' => $data['status'],
                ]
            );

            if ($specialist->status !== $data['status']) {
                throw new LogicException(
                    "Specialist [{$data['email']}] has an unexpected status."
                );
            }

            if ($data['status'] === 'active') {
                $this->createDemoDocuments($user);
            }
        }
    }

    private function createDemoDocuments(User $user): void
    {
        $documents = [
            'id_card' => 'wanas-demo-id-card.pdf',
            'license' => 'wanas-demo-license.png',
        ];

        foreach ($documents as $type => $filename) {
            $sourcePath = database_path(
                'seeders/demo-documents/' . $filename
            );

            if (!file_exists($sourcePath)) {
                throw new LogicException(
                    "Demo document not found: {$filename}"
                );
            }

            $storedPath = "verification-documents/{$user->id}/{$filename}";

            $stored = Storage::disk('local')->put(
                $storedPath,
                file_get_contents($sourcePath)
            );

            if (!$stored) {
                throw new LogicException(
                    "Failed to store demo document: {$filename}"
                );
            }

            VerificationDocument::updateOrCreate(
                [
                    'userId' => $user->id,
                    'documentType' => $type,
                ],
                [
                    'fileUrl' => $storedPath,
                    'status' => 'approved',
                ]
            );
        }
    }
}
