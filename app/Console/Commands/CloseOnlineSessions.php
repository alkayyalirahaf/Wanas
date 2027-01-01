<?php

namespace App\Console\Commands;

use App\Models\OnlineSession;
use App\Services\OnlineMeetingService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class CloseOnlineSessions extends Command
{
    protected $signature = 'meetings:reconcile';
    protected $description = 'Close canceled or expired online consultations and refresh meeting status.';

    public function handle(OnlineMeetingService $meetings): int
    {
        if (!Schema::hasTable('online_sessions')) return self::SUCCESS;

        $successful = true;
        OnlineSession::where('status', '!=', 'ended')->with('booking')->chunkById(50,
            function ($sessions) use ($meetings, &$successful) {
                foreach ($sessions as $session) {
                    if (!$meetings->reconcile($session)) $successful = false;
                }
            });

        return $successful ? self::SUCCESS : self::FAILURE;
    }
}
