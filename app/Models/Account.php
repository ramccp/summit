<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Database\Factories\AccountFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/** Somewhere money sits, or a card it is owed on. */
#[Fillable(['name', 'kind', 'opening', 'archived'])]
class Account extends Model
{
    /** @use HasFactory<AccountFactory> */
    use BelongsToUser, HasFactory;

    public const KINDS = ['cash', 'bank', 'upi', 'card'];

    protected $attributes = ['opening' => 0, 'archived' => false];

    protected function casts(): array
    {
        return ['opening' => 'integer', 'archived' => 'boolean'];
    }

    public function isUsed(): bool
    {
        return Entry::where('account_id', $this->id)->orWhere('to_account_id', $this->id)->exists();
    }

    /** Set `balance` on each account: what it opened with, plus everything in, minus everything out.
     *
     * @param  Collection<int, Account>  $accounts
     * @return Collection<int, Account>
     */
    public static function withBalances(Collection $accounts): Collection
    {
        $moves = Entry::selectRaw("account_id, sum(case when kind = 'income' then amount else 0 end) as came")
            ->selectRaw("sum(case when kind = 'income' then 0 else amount end) as went")
            ->groupBy('account_id')->toBase()->get()->keyBy('account_id');
        $received = Entry::whereNotNull('to_account_id')->selectRaw('to_account_id, sum(amount) as came')
            ->groupBy('to_account_id')->toBase()->pluck('came', 'to_account_id');

        return $accounts->each(function (Account $account) use ($moves, $received): void {
            $own = $moves->get($account->id);
            $account->setAttribute('balance', $account->opening
                + (int) ($own->came ?? 0) - (int) ($own->went ?? 0) + (int) ($received[$account->id] ?? 0));
        });
    }
}
