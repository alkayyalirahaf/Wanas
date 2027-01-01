<?php

namespace App\Services;

use App\Models\OnlineSession;
use GetStream\ClientBuilder;
use GetStream\Exceptions\StreamApiException;
use GetStream\GeneratedModels as Stream;
use GetStream\VideoClient;
use RuntimeException;

class StreamVideoService
{
    public const CALL_TYPE = 'wanas_consultation';

    public function configured(): bool
    {
        return filled(config('services.stream.key')) && filled(config('services.stream.secret'));
    }

    protected function client(): VideoClient
    {
        return (new ClientBuilder())
            ->apiKey(config('services.stream.key'))
            ->apiSecret(config('services.stream.secret'))
            ->baseUrl('https://video.stream-io-api.com')
            ->connectTimeout(3)->requestTimeout(8)
            ->buildVideoClient();
    }

    // Each participant receives a booking-specific identity, not a global Wanas
    // user token. A token for one booking cannot join another booking.
    public function participantId(OnlineSession $session, bool $specialist): string
    {
        return 'wanas-'.$session->providerCallId.($specialist ? '-specialist' : '-member');
    }

    private function assertPrivateCallType(VideoClient $client): void
    {
        // App-level development switches can bypass otherwise private call grants.
        $app = $client->getApp()->data->app;
        if ($app?->disableAuthChecks !== false || $app?->disablePermissionsChecks !== false) {
            throw new RuntimeException('Stream authentication and permission checks must be enabled.');
        }

        $type = $client->getCallType(self::CALL_TYPE)->data;
        $allowed = ['read-call', 'join-call', 'send-audio', 'send-video'];
        $grants = $type->grants ?? [];
        $memberGrants = $grants['call_member'] ?? [];
        if (array_diff($allowed, $memberGrants) || array_diff($memberGrants, $allowed)) {
            throw new RuntimeException('Stream consultation member permissions are not configured safely.');
        }
        foreach ($grants as $role => $permissions) {
            if ($role !== 'call_member' && $permissions !== []) {
                throw new RuntimeException('Stream consultation grants must be restricted to call members.');
            }
        }
    }

    public function prepare(OnlineSession $session, int $remainingSeconds): Stream\CallResponse
    {
        $client = $this->client();
        $this->assertPrivateCallType($client);
        $memberId = $this->participantId($session, false);
        $specialistId = $this->participantId($session, true);

        if ($session->status === 'pending') {
            $client->upsertUsers([
                $memberId => ['id' => $memberId, 'role' => 'user', 'name' => 'المستفيد'],
                $specialistId => ['id' => $specialistId, 'role' => 'user', 'name' => 'الأخصائي'],
            ]);

            $response = $client->getOrCreateCall(self::CALL_TYPE, $session->providerCallId,
                new Stream\GetOrCreateCallRequest(
                    data: new Stream\CallRequest(
                        createdByID: $specialistId,
                        members: [
                            new Stream\MemberRequest(userID: $memberId, role: 'call_member'),
                            new Stream\MemberRequest(userID: $specialistId, role: 'call_member'),
                        ],
                        settingsOverride: new Stream\CallSettingsRequest(
                            audio: new Stream\AudioSettingsRequest(micDefaultOn: false, defaultDevice: 'speaker', accessRequestEnabled: false),
                            backstage: new Stream\BackstageSettingsRequest(enabled: false),
                            video: new Stream\VideoSettingsRequest(enabled: true, cameraDefaultOn: false, accessRequestEnabled: false),
                            recording: new Stream\RecordSettingsRequest(mode: 'disabled'),
                            individualRecording: new Stream\IndividualRecordingSettingsRequest(mode: 'disabled'),
                            rawRecording: new Stream\RawRecordingSettingsRequest(mode: 'disabled'),
                            frameRecording: new Stream\FrameRecordingSettingsRequest(mode: 'disabled'),
                            transcription: new Stream\TranscriptionSettingsRequest(mode: 'disabled', closedCaptionMode: 'disabled'),
                            screensharing: new Stream\ScreensharingSettingsRequest(enabled: false, accessRequestEnabled: false),
                            broadcasting: new Stream\BroadcastSettingsRequest(enabled: false),
                            lifecycle: new Stream\LifecycleSettingsRequest(mode: 'single_use'),
                            limits: new Stream\LimitsSettingsRequest(
                                maxParticipants: 2, maxParticipantsExcludeRoles: [],
                                maxParticipantsExcludeOwner: false, maxDurationSeconds: max(1, $remainingSeconds)
                            ),
                        ),
                    ),
                    ring: false, notify: false, membersLimit: 100,
                ))->data;
        } else {
            $response = $client->getCall(self::CALL_TYPE, $session->providerCallId, membersLimit: 100)->data;
        }

        $call = $response->call;
        $ids = array_map(fn ($member) => $member->userID ?? $member->user?->id, $response->members ?? []);
        sort($ids);
        $expected = [$memberId, $specialistId];
        sort($expected);
        if (!$call || $call->id !== $session->providerCallId || $call->type !== self::CALL_TYPE || $ids !== $expected) {
            throw new RuntimeException('Stream consultation membership could not be verified.');
        }
        foreach ($response->members as $member) {
            if ($member->role !== 'call_member') {
                throw new RuntimeException('Unexpected Stream consultation member role.');
            }
        }

        if ($call->endedAt) {
            return $call;
        }

        $settings = $call->settings;
        if ($settings?->lifecycle?->mode !== 'single_use'
            || $settings?->limits?->maxParticipants !== 2
            || $settings?->limits?->maxParticipantsExcludeOwner !== false
            || !empty($settings?->limits?->maxParticipantsExcludeRoles)
            || $settings?->recording?->mode !== 'disabled'
            || $settings?->individualRecording?->mode !== 'disabled'
            || $settings?->rawRecording?->mode !== 'disabled'
            || $settings?->frameRecording?->mode !== 'disabled'
            || $settings?->transcription?->mode !== 'disabled'
            || $settings?->transcription?->closedCaptionMode !== 'disabled'
            || $settings?->screensharing?->enabled !== false
            || $settings?->broadcasting?->enabled !== false) {
            throw new RuntimeException('Stream consultation settings could not be verified.');
        }

        return $call;
    }

    public function credentials(OnlineSession $session, bool $specialist, int $seconds): array
    {
        $userId = $this->participantId($session, $specialist);

        return [
            'apiKey' => config('services.stream.key'),
            'callType' => self::CALL_TYPE,
            'callId' => $session->providerCallId,
            'userId' => $userId,
            'token' => $this->client()->createUserToken($userId, [], max(1, min(300, $seconds))),
        ];
    }

    public function currentCall(OnlineSession $session): ?Stream\CallResponse
    {
        try {
            return $this->client()->getCall(self::CALL_TYPE, $session->providerCallId)->data->call
                ?? throw new RuntimeException('Stream call response was incomplete.');
        } catch (StreamApiException $exception) {
            if ($exception->getStatusCode() === 404) {
                return null;
            }
            throw $exception;
        }
    }

    public function end(OnlineSession $session): ?Stream\CallResponse
    {
        $client = $this->client();
        try {
            $call = $client->getCall(self::CALL_TYPE, $session->providerCallId)->data->call;
            if (!$call) {
                throw new RuntimeException('Stream call response was incomplete.');
            }
            if (!$call->endedAt) {
                $client->endCall(self::CALL_TYPE, $session->providerCallId);
            }
            return $call;
        } catch (StreamApiException $exception) {
            // A pending local session may never have been created remotely.
            if ($exception->getStatusCode() !== 404) {
                throw $exception;
            }
            return null;
        }
    }
}
