<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;
class SpecialistDocumentController extends Controller
{
    public function store(Request $request)
    {
        $validated = $request->validate([
            'id_card' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'license' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ]);

        $user = $request->user();

        if (!$user->specialistProfile) {
            return response()->json([
                'message' => 'Specialist profile not found.'
            ], 404);
        }

        $storedPaths = [];

        try {
            $documents = DB::transaction(function () use ($validated, $user, &$storedPaths) {

                $documents = [];

                foreach (['id_card', 'license'] as $type) {

                    $path = $validated[$type]->store(
                        'verification-documents/' . $user->id,
                        'local'
                    );

                    if (!$path) {
                        throw new \RuntimeException('File storage failed.');
                    }

                    $storedPaths[] = $path;

                    $documents[] = $user->verificationDocuments()->create([
                        'documentType' => $type,
                        'fileUrl' => $path,
                        'status' => 'pending',
                    ]);
                }

                return $documents;
            });

        } catch (Throwable $e) {

            foreach ($storedPaths as $path) {
                Storage::disk('local')->delete($path);
            }

            throw $e;
        }

        return response()->json([
            'message' => 'Documents uploaded successfully.',
            'documents' => $documents,
        ], 201);
    }
}
