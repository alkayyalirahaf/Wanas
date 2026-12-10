<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Booking;
class CompleteBookings extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'bookings:complete';

    /**
     * The console command description.
     *
     * @var string
     */

    protected $description = 'Automatically complete bookings after their sessions end.';
    /**
     * Execute the console command.
     */
    public function handle()
    {
        $completedBookings = Booking::where('status', 'Confirmed')
            ->where('endsAt', '<=', now())
            ->update(['status' => 'Completed']);

        $this->info("{$completedBookings} bookings completed successfully.");

        return Command::SUCCESS;
    }
}
