<?php

namespace App\Support;

use App\Models\Account;
use App\Models\Entry;
use App\Models\Repeating;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

/** Everything the signed-in member has to pay or receive, date by date. */
final class Dues
{
    /** @var Collection<int, Repeating> */
    public readonly Collection $all;

    /** @var array<int, Loan> */
    public readonly array $loans;

    /** @var array<int, int> What is owed now on each card that has a bill here. */
    public readonly array $owed;

    /** @var array<int, list<array{0: string, 1: int}>> Money moved to a card without naming a bill. */
    private readonly array $moved;

    private readonly string $today;

    public function __construct(User $user)
    {
        $this->today = $user->today()->toDateString();
        $this->all = Repeating::with('payments')->orderBy('id')->get();
        $this->loans = $this->all->where('type', 'emi')->mapWithKeys(fn (Repeating $one) => [$one->id => new Loan($one)])->all();

        $cards = $this->all->where('type', 'card')->pluck('account_id')->filter()->unique()->values();
        $this->owed = Account::withBalances(Account::whereIn('id', $cards)->get())
            ->mapWithKeys(fn (Account $card) => [$card->id => max(0, -(int) $card->getAttribute('balance'))])->all();
        $moved = [];

        foreach ($cards->isEmpty() ? [] : Entry::whereIn('to_account_id', $cards)->whereNull('repeating_id')->get() as $entry) {
            $moved[(int) $entry->to_account_id][] = [$entry->happened_on->toDateString(), $entry->amount];
        }

        $this->moved = $moved;
    }

    /**
     * Due dates from one day to another, soonest first.
     *
     * @return list<array<string, mixed>>
     */
    public function between(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $dues = [];

        foreach ($this->all as $one) {
            foreach ($this->of($one, $to->toDateString()) as $due) {
                if ($due['due_on'] >= $from->toDateString()) {
                    $dues[] = $due;
                }
            }
        }

        usort($dues, fn (array $a, array $b) => [$a['due_on'], $a['id']] <=> [$b['due_on'], $b['id']]);

        return $dues;
    }

    /**
     * Not settled yet, from the very first due date until the day given.
     *
     * @return list<array<string, mixed>>
     */
    public function open(CarbonImmutable $to): array
    {
        return array_values(array_filter(
            $this->between(CarbonImmutable::create(2000), $to),
            fn (array $due) => in_array($due['state'], ['due', 'part', 'late'], true),
        ));
    }

    /** @return list<array<string, mixed>> */
    public function of(Repeating $one, string $to): array
    {
        if ($one->type === 'card') {
            return $this->ofCard($one, $to);
        }

        $paid = $one->payments->whereNotNull('due_on')->groupBy(fn ($entry) => (string) $entry->due_on?->toDateString())
            ->map(fn ($entries) => (int) $entries->sum('amount'));
        $loan = $this->loans[$one->id] ?? null;
        $ends = $one->ends_on?->toDateString();
        $dues = [];

        for ($i = 0; ($date = $one->dueDate($i)->toDateString()) <= $to; $i++) {
            $amount = $one->amountOn($date);
            $got = (int) ($paid[$date] ?? 0);

            if ($ends !== null && $date > $ends) {
                break;
            }

            // A loan ends by itself, on a smaller last payment.
            if ($loan && $loan->monthsLeft !== null && $i >= $loan->counted) {
                $place = $i - $loan->counted + 1;

                if ($place > $loan->monthsLeft) {
                    break;
                }

                $amount = $place === $loan->monthsLeft ? $loan->lastAmount : $amount;
            }

            if ($one->stopped && ! $got) {
                continue;
            }

            $state = match (true) {
                $got >= $amount => 'paid',
                in_array($date, $one->skipped ?? [], true) => 'skipped',
                // Only the last part payment of a loan is known to settle it.
                $loan && $got > 0 && $loan->balance === 0 => 'paid',
                $got > 0 => 'part',
                $date < $this->today => 'late',
                default => 'due',
            };
            $dues[] = [
                'id' => $one->id, 'due_on' => $date, 'type' => $one->type, 'kind' => $one->kind(), 'name' => $one->name, 'person' => $one->person,
                'amount' => $amount, 'paid' => $got, 'state' => $state, 'account_id' => $one->account_id, 'shared' => $one->shared,
            ];
        }

        return $dues;
    }

    /**
     * A card bill has no fixed amount. The first one not settled asks for what
     * is owed now. Money simply moved to the card in the month before the due
     * date settles it too.
     *
     * @return list<array<string, mixed>>
     */
    private function ofCard(Repeating $one, string $to): array
    {
        $dues = [];
        $asked = false;

        if ($one->account_id === null) {
            return [];
        }

        for ($i = 0; ($date = $one->dueDate($i)->toDateString()) <= $to; $i++) {
            $after = $i ? $one->dueDate($i - 1)->toDateString() : $one->starts_on->subMonthNoOverflow()->toDateString();
            $got = (int) $one->payments->filter(fn (Entry $entry) => $entry->due_on?->toDateString() === $date)->sum('amount');

            foreach ($this->moved[$one->account_id] ?? [] as [$day, $amount]) {
                $got += $day > $after && $day <= $date ? $amount : 0;
            }

            if (($one->ends_on !== null && $date > $one->ends_on->toDateString()) || ($one->stopped && ! $got)) {
                continue;
            }

            $state = match (true) {
                $got > 0 => 'paid',
                in_array($date, $one->skipped ?? [], true) => 'skipped',
                $date < $this->today => 'late',
                default => 'due',
            };
            $open = $state === 'late' || $state === 'due';
            $dues[] = [
                'id' => $one->id, 'due_on' => $date, 'type' => 'card', 'kind' => 'expense', 'name' => $one->name, 'person' => null,
                'amount' => $open ? ($asked ? 0 : $this->owed[$one->account_id] ?? 0) : $got,
                'paid' => $open ? 0 : $got, 'state' => $state, 'account_id' => $one->account_id, 'shared' => false,
            ];
            $asked = $asked || $open;
        }

        return $dues;
    }
}
