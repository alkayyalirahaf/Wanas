<?php

namespace App\Http\Controllers\Api\Facilitator;

use App\Http\Controllers\Controller;
use App\Models\Group;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Throwable;

class GroupController extends Controller
{
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'topic' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string'],
            'coverImageUrl' => ['nullable', 'string', 'max:255'],
            'coverImage' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'isPrivate' => ['required', 'boolean'],
        ]);

        $image = $validated['coverImage'] ?? null;
        unset($validated['coverImage']);
        $path = null;

        try {
            if ($image) {
                $path = $image->store('group-covers', 'public');
                if (!$path) {
                    throw new \RuntimeException('Unable to store group cover image.');
                }
                $validated['coverImageUrl'] = $request->getSchemeAndHttpHost() . '/storage/' . $path;
            }

            $group = Group::create([
                ...$validated,
                'ownerId' => auth()->id(),
            ]);
        } catch (Throwable $exception) {
            if ($path) {
                Storage::disk('public')->delete($path);
            }
            throw $exception;
        }

        return response()->json([
            'message' => 'Group created successfully.',
            'group' => $group,
        ], 201);
    }

    public function index()
    {
        $groups = Group::where('ownerId', auth()->id())
            ->latest()
            ->paginate(10);

        return response()->json($groups);
    }

    public function show($id)
    {
        $group = Group::where('ownerId', auth()->id())
            ->withCount('memberships')
            ->findOrFail($id);

        return response()->json($group);
    }

    public function update(Request $request, $id)
    {
        $group = Group::where('ownerId', auth()->id())
            ->findOrFail($id);

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:150'],
            'topic' => ['sometimes', 'nullable', 'string', 'max:50'],
            'description' => ['sometimes', 'nullable', 'string'],
            'coverImageUrl' => ['sometimes', 'nullable', 'string', 'max:255'],
            'isPrivate' => ['sometimes', 'required', 'boolean'],
        ]);

        $group->update($validated);

        return response()->json([
            'message' => 'Group updated successfully.',
            'group' => $group,
        ]);
    }

    public function archive($id)
    {
        $group = Group::where('ownerId', auth()->id())
            ->where('status', 'Active')
            ->findOrFail($id);

        $group->update([
            'status' => 'Archived',
        ]);

        return response()->json([
            'message' => 'Group archived successfully.',
            'group' => $group,
        ]);
    }

    public function restore($id)
    {
        $group = Group::where('ownerId', auth()->id())
            ->where('status', 'Archived')
            ->findOrFail($id);

        $group->update([
            'status' => 'Active',
        ]);

        return response()->json([
            'message' => 'Group restored successfully.',
            'group' => $group,
        ]);
    }
}
