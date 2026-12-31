<?php

namespace App\Support;

use App\Models\Entry;
use App\Models\Group;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use stdClass;

/** One month of a group's shared spending, as seen by one of its members. */
final class GroupMonth
{
    /** @var array{0: string, 1: string} */
    private array $range;

    private readonly CarbonImmutable $first;

    public function __construct(private readonly Group $group, private readonly User $viewer, CarbonImmutable $month)
    {
        $this->first = $month->startOfMonth();
        $this->range = [$this->first->toDateString(), $this->first->endOfMonth()->toDateString()];
    }

    /** @return array{cap: int, spent: int, left: int, perDay: int|null, daysLeft: int|null} */
    public function totals(): array
    {
        $today = $this->viewer->today();
        $cap = $this->group->capFor($this->first->format('Y-m'));
        $spent = (int) $this->shared()->sum('entries.amount');
        $days = $this->first->format('Y-m') === $today->format('Y-m') ? $this->first->daysInMonth - $today->day + 1 : null;

        return [
            'cap' => $cap,
            'spent' => $spent,
            'left' => $cap - $spent,
            'perDay' => $cap > 0 && $days ? intdiv(max(0, $cap - $spent), $days * 100) * 100 : null,
            'daysLeft' => $days,
        ];
    }

    /**
     * What the group may know about a shared expense: how much, when, on what
     * and by whom. Never the account it was paid from, nor the bill.
     *
     * @return Collection<int, array{id: int, user_id: int, amount: int, happened_on: string, note: string|null, category: string, icon: string}>
     */
    public function entries(): Collection
    {
        return $this->shared()
            ->leftJoin('categories', 'categories.id', '=', 'entries.category_id')
            ->orderByDesc('entries.happened_on')->orderByDesc('entries.id')
            ->toBase()
            ->get(['entries.id', 'entries.user_id', 'entries.amount', 'entries.happened_on', 'entries.note', 'categories.name as category', 'categories.icon'])
            ->map(fn (stdClass $row) => [
                'id' => (int) $row->id,
                'user_id' => (int) $row->user_id,
                'amount' => (int) $row->amount,
                'happened_on' => substr($row->happened_on, 0, 10),
                'note' => $row->note === null ? null : (string) $row->note,
                'category' => (string) ($row->category ?? 'Other'),
                'icon' => (string) ($row->icon ?? 'other'),
            ]);
    }

    /**
     * Everyone in the group now, and anyone who has left but shared something this month.
     *
     * @return Collection<int, array{id: int, name: string, member: bool, color: int|null, spent: int}>
     */
    public function people(): Collection
    {
        $spent = $this->shared()->groupBy('entries.user_id')->toBase()
            ->selectRaw('entries.user_id, sum(entries.amount) as total')->pluck('total', 'user_id');

        return User::where('group_id', $this->group->id)->orWhereIn('id', $spent->keys())->orderBy('id')
            ->get(['id', 'name', 'group_id', 'group_color'])
            ->map(function (User $user) use ($spent): array {
                $member = $user->group_id === $this->group->id;

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'member' => $member,
                    'color' => $member ? $user->group_color : null,
                    'spent' => (int) ($spent[$user->id] ?? 0),
                ];
            });
    }

    /**
     * The one place that reads across members, and only what they shared with this group.
     *
     * @return Builder<Entry>
     */
    private function shared(): Builder
    {
        return Entry::withoutGlobalScope('owner')->where('entries.group_id', $this->group->id)
            ->where('entries.kind', 'expense')->whereBetween('entries.happened_on', $this->range);
    }
}
