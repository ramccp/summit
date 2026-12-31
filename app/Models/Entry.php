<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Carbon\CarbonImmutable;
use Database\Factories\EntryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/**
 * One movement of money: spent, received, or moved between the member's own accounts.
 *
 * @property CarbonImmutable $happened_on
 * @property CarbonImmutable|null $due_on
 */
#[Fillable(['kind', 'amount', 'happened_on', 'account_id', 'to_account_id', 'category_id', 'note', 'bill', 'group_id', 'repeating_id', 'due_on'])]
class Entry extends Model
{
    /** @use HasFactory<EntryFactory> */
    use BelongsToUser, HasFactory;

    public const KINDS = ['expense', 'income', 'transfer'];

    protected function casts(): array
    {
        return ['amount' => 'integer', 'happened_on' => 'date:Y-m-d', 'due_on' => 'date:Y-m-d'];
    }

    protected static function booted(): void
    {
        static::updated(function (Entry $entry): void {
            $old = $entry->getPrevious()['bill'] ?? null;

            if ($old && $entry->wasChanged('bill')) {
                Storage::disk('local')->delete($old);
            }
        });
        static::deleted(fn (Entry $entry) => $entry->bill && Storage::disk('local')->delete($entry->bill));
    }

    /** @return array<string, mixed> */
    public function forPage(): array
    {
        return [
            ...$this->only(['id', 'kind', 'amount', 'account_id', 'to_account_id', 'category_id', 'note']),
            'shared' => $this->group_id !== null,
            'happened_on' => $this->happened_on->toDateString(),
            'bill' => match (true) {
                $this->bill === null => null,
                str_ends_with($this->bill, '.pdf') => 'pdf',
                default => 'photo',
            },
        ];
    }
}
