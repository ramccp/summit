<?php

namespace App\Support;

use App\Models\Account;
use App\Models\Category;
use App\Models\User;

/** What a new member starts with, so the first expense needs no setting up. */
final class StarterMoney
{
    private const ACCOUNTS = ['Cash' => 'cash', 'Bank' => 'bank'];

    private const CATEGORIES = [
        'expense' => [
            'Groceries' => 'basket', 'Eating out' => 'food', 'Travel' => 'bus', 'Fuel' => 'fuel',
            'Bills' => 'bill', 'Home' => 'home', 'Health' => 'health', 'Shopping' => 'shopping',
            'Family' => 'family', 'Education' => 'education', 'Fun' => 'fun', 'Other' => 'other',
        ],
        'income' => ['Salary' => 'work', 'Business' => 'store', 'Interest' => 'savings', 'Other income' => 'other'],
    ];

    public static function giveTo(User $user): void
    {
        foreach (self::ACCOUNTS as $name => $kind) {
            (new Account(['name' => $name, 'kind' => $kind]))->forceFill(['user_id' => $user->id])->save();
        }

        foreach (self::CATEGORIES as $kind => $categories) {
            foreach ($categories as $name => $icon) {
                (new Category(['name' => $name, 'icon' => $icon]))
                    ->forceFill(['user_id' => $user->id, 'kind' => $kind])->save();
            }
        }
    }
}
