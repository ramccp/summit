<?php

namespace App\Support;

use App\Models\Repeating;

/**
 * Where a loan stands, worked out from what was really paid. Interest is
 * charged each month on what is still owed; the rest of the EMI reduces it.
 * The bank's own rounding can differ by a few rupees.
 */
final class Loan
{
    public readonly int $balance;

    public readonly int $interestPaid;

    /** Months still to pay after the last one paid. Null when the EMI would never clear it. */
    public readonly ?int $monthsLeft;

    public readonly int $interestLeft;

    /** The final payment is usually smaller than the others. */
    public readonly int $lastAmount;

    /** How many due dates have been counted into the balance. */
    public readonly int $counted;

    public function __construct(public readonly Repeating $loan)
    {
        $payments = $loan->payments;
        $paid = $payments->whereNotNull('due_on')->groupBy(fn ($entry) => (string) $entry->due_on?->toDateString())
            ->map(fn ($entries) => (int) $entries->sum('amount'));
        $extras = $payments->whereNull('due_on')->map(fn ($entry) => [$entry->happened_on->toDateString(), $entry->amount])->values()->all();
        $until = (string) $paid->keys()->max();
        $balance = (int) $loan->principal;
        $interest = 0;
        $index = 0;

        while ($until !== '' && ($due = $loan->dueDate($index)->toDateString()) <= $until) {
            while ($extras && $extras[0][0] < $due) {
                $balance -= array_shift($extras)[1];
            }

            $month = self::interest(max(0, $balance), (int) $loan->rate);
            $interest += $month;
            $balance += $month - (int) ($paid[$due] ?? 0);
            $index++;
        }

        $this->counted = $index;
        $this->interestPaid = $interest;
        $this->balance = max(0, $balance - array_sum(array_column($extras, 1)));
        $rest = self::finish($this->balance, (int) $loan->rate, $loan->amountOn($loan->dueDate($index)->toDateString()));
        $this->monthsLeft = $rest['months'] ?? null;
        $this->interestLeft = $rest['interest'] ?? 0;
        $this->lastAmount = $rest['last'] ?? 0;
    }

    public static function interest(int $balance, int $rate): int
    {
        return (int) round($balance * $rate / 120000);
    }

    /** @return array{months: int, interest: int, last: int}|null */
    public static function finish(int $balance, int $rate, int $emi): ?array
    {
        [$months, $total, $last] = [0, 0, 0];

        while ($balance > 0) {
            $interest = self::interest($balance, $rate);

            if ($emi <= $interest || ++$months > 600) {
                return null;
            }

            $total += $interest;
            // A few rupees left by rounding go into the last payment, not into one more month.
            $last = $balance + $interest <= intdiv($emi * 101, 100) ? $balance + $interest : $emi;
            $balance += $interest - $last;
        }

        return ['months' => $months, 'interest' => $total, 'last' => $last];
    }

    /** @return array<string, mixed> */
    public function forPage(): array
    {
        $next = $this->loan->dueDate($this->counted);
        $emi = $this->loan->amountOn($next->toDateString());
        $interest = self::interest($this->balance, (int) $this->loan->rate);

        return [
            'balance' => $this->balance,
            'principal' => $this->loan->principal,
            'rate' => $this->loan->rate,
            'emi' => $emi,
            'monthsLeft' => $this->monthsLeft,
            'interestLeft' => $this->interestLeft,
            'interestPaid' => $this->interestPaid,
            'nextInterest' => $interest,
            'nextPrincipal' => max(0, min($emi - $interest, $this->balance)),
            'endsOn' => $this->monthsLeft ? $this->loan->dueDate($this->counted + $this->monthsLeft - 1)->toDateString() : null,
        ];
    }
}
