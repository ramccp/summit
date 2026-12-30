<?php

use App\Models\Invite;
use Illuminate\Support\Facades\Artisan;

Artisan::command('summit:owner-link', function () {
    [, $link] = Invite::issue('Owner', admin: true);
    $this->info('Open this link to create the owner account. It works once, for 7 days:');
    $this->line($link);
})->purpose('Make a sign-up link for the owner, who can then invite others');
