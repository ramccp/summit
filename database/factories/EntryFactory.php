<?php

namespace Database\Factories;

use App\Models\Account;
use App\Models\Entry;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Entry> */
class EntryFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'account_id' => fn (array $entry) => Account::factory()->state(['user_id' => $entry['user_id']]),
            'kind' => 'expense',
            'amount' => 10000,
            'happened_on' => now('Asia/Kolkata')->toDateString(),
        ];
    }
}
