<?php

namespace App\Console\Commands;

use App\Services\OrganizerRegistrationService;
use Illuminate\Console\Command;

class ExpireOrganizerSubscriptions extends Command
{
    protected $signature = 'organizer:expire-subscriptions';

    protected $description = 'Expire ended organizer subscriptions and downgrade those users to guest';

    public function handle(OrganizerRegistrationService $registrations): int
    {
        $expired = $registrations->expireSubscriptions();

        $this->info("Expired {$expired} subscription(s).");

        return self::SUCCESS;
    }
}
