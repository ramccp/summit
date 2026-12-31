<?php

namespace App\Support;

use App\Models\Budget;
use App\Models\Category;
use App\Models\Entry;
use App\Models\User;
use Carbon\CarbonImmutable;

/** One month of the signed-in member's money, measured against their budget. */
final class MonthMoney
{
    /** @var list<array{id: int, name: string, icon: string, limit: int, spent: int}> */
    public readonly array $budgets;

    public readonly int $spent;

    public readonly int $received;

    /** Days left to spend in, counting today. Null when the month is not the current one. */
    public readonly ?int $daysLeft;

    public function __construct(User $user, public readonly CarbonImmutable $month)
    {
        $today = $user->today();
        $first = $month->startOfMonth();
        $sums = Entry::whereBetween('happened_on', [$first->toDateString(), $first->endOfMonth()->toDateString()])
            ->whereIn('kind', ['expense', 'income'])
            ->groupBy('kind', 'category_id')->selectRaw('kind, category_id, sum(amount) as total')->toBase()->get();

        $this->spent = (int) $sums->where('kind', 'expense')->sum('total');
        $this->received = (int) $sums->where('kind', 'income')->sum('total');
        $this->daysLeft = $first->format('Y-m') === $today->format('Y-m') ? $first->daysInMonth - $today->day + 1 : null;

        $spent = $sums->where('kind', 'expense')->pluck('total', 'category_id');
        $limits = Budget::inForce($first->format('Y-m'));

        $this->budgets = Category::where('kind', 'expense')->orderBy('id')->get()
            ->map(fn (Category $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'icon' => $category->icon,
                'limit' => (int) ($limits[$category->id] ?? 0),
                'spent' => (int) ($spent[$category->id] ?? 0),
                'archived' => $category->archived,
            ])
            // A removed category still counts in the months it was used.
            ->filter(fn (array $row) => $row['spent'] > 0 || ($row['limit'] > 0 && ! $row['archived']))
            ->map(fn (array $row) => array_diff_key($row, ['archived' => 0]))
            ->values()->all();
    }

    /** @return array<string, mixed> */
    public function forPage(): array
    {
        $limited = collect($this->budgets)->where('limit', '>', 0);
        $limit = (int) $limited->sum('limit');
        $left = $limit - (int) $limited->sum('spent');

        return [
            'spent' => $this->spent,
            'received' => $this->received,
            'limit' => $limit,
            'left' => $left,
            // Whole rupees, rounded down, so following it never overshoots.
            'perDay' => $limit > 0 && $this->daysLeft ? intdiv(max(0, $left), $this->daysLeft * 100) * 100 : null,
            'daysLeft' => $this->daysLeft,
        ];
    }

    /** What is left in one category, or null when it has no limit. */
    public function leftIn(int $category): ?int
    {
        $row = collect($this->budgets)->firstWhere('id', $category);

        return $row && $row['limit'] > 0 ? $row['limit'] - $row['spent'] : null;
    }
}
