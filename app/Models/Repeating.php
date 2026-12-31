<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Money that comes round again: rent received, a loan EMI, a bill, or income.
 * A credit card bill comes round too; there `account_id` is the card itself.
 * It only says what is due. A payment is an entry pointing back here.
 *
 * @property CarbonImmutable $starts_on
 * @property CarbonImmutable|null $ends_on
 * @property array<string, int> $amounts
 * @property list<string>|null $skipped
 */
#[Fillable(['type', 'name', 'every', 'starts_on', 'ends_on', 'amounts', 'skipped', 'account_id', 'category_id', 'shared', 'person', 'deposit', 'principal', 'rate', 'stopped'])]
class Repeating extends Model
{
    use BelongsToUser;

    public const TYPES = ['rent', 'emi', 'card', 'bill', 'income'];

    /** Months between due dates. A week is counted in days. */
    public const EVERY = ['week' => 0, 'month' => 1, 'quarter' => 3, 'half' => 6, 'year' => 12];

    protected $attributes = ['every' => 'month', 'shared' => false, 'stopped' => false];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d', 'amounts' => 'array', 'skipped' => 'array',
            'shared' => 'boolean', 'stopped' => 'boolean', 'account_id' => 'integer', 'category_id' => 'integer',
            'deposit' => 'integer', 'principal' => 'integer', 'rate' => 'integer',
        ];
    }

    /** @return HasMany<Entry, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(Entry::class)->orderBy('happened_on')->orderBy('id');
    }

    public function kind(): string
    {
        return match ($this->type) {
            'rent', 'income' => 'income',
            // What was bought is already counted, so paying the card only moves money.
            'card' => 'transfer',
            default => 'expense',
        };
    }

    /** The due date number `$index`, from 0. The 31st falls on the last day of a shorter month. */
    public function dueDate(int $index): CarbonImmutable
    {
        return $this->every === 'week'
            ? $this->starts_on->addWeeks($index)
            : $this->starts_on->addMonthsNoOverflow($index * self::EVERY[$this->every]);
    }

    public function amountOn(string $due): int
    {
        $amount = 0;
        $amounts = $this->amounts;
        ksort($amounts);

        foreach ($amounts as $from => $value) {
            if ($from <= $due || $amount === 0) {
                $amount = $value;
            }
        }

        return $amount;
    }
}
