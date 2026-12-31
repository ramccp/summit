<?php

namespace App\Http\Controllers;

use App\Models\DayGoal;
use App\Models\DayPriority;
use App\Models\Entry;
use App\Models\HealthDay;
use App\Models\HealthTarget;
use App\Models\Meal;
use App\Models\Task;
use App\Models\WorkoutSet;
use App\Support\Dues;
use App\Support\GroupMonth;
use App\Support\MonthMoney;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TodayController extends Controller
{
    public function show(Request $request, ?string $date = null): Response|RedirectResponse
    {
        $today = $request->user()->today();
        $day = $date === null ? $today : $this->day($date);

        $priority = DayPriority::where('day', $day->toDateString())->first();
        $goals = DayGoal::where('day', $day->toDateString())->orderBy('id')->get();
        $tasks = $this->tasksFor($day, $today)->orderByRaw('due_on is null, due_on')->orderBy('id')->get();

        return Inertia::render('today', [
            'date' => $day->toDateString(),
            'today' => $today->toDateString(),
            'priority' => $priority?->only(['title', 'done']),
            'goals' => $goals->map->only(['id', 'title', 'done'])->values(),
            'tasks' => $tasks->map->forPage()->values(),
            'week' => $this->week($day, $today),
            'spent' => Entry::where('happened_on', $day->toDateString())->where('kind', 'expense')
                ->orderByDesc('id')->get()->map->forPage()->values(),
            // How earlier notes were filed, so the same words need no choosing again.
            'remembered' => (object) Entry::whereNotNull('note')->whereNotNull('category_id')
                ->orderByDesc('id')->limit(300)->get(['note', 'category_id'])->reverse()
                ->mapWithKeys(fn (Entry $entry) => [mb_strtolower($entry->note) => $entry->category_id])->all(),
            'groupMoney' => $request->user()->group
                ? (new GroupMonth($request->user()->group, $request->user(), $day))->totals()
                : null,
            // What to pay or receive in the coming week, and anything missed.
            'dues' => $day->equalTo($today) ? (new Dues($request->user()))->open($today->addDays(7)) : [],
            'health' => $day->lte($today) ? [
                ...(HealthDay::firstWhere('day', $day->toDateString()) ?? new HealthDay)->only(['water', 'steps']),
                'kcal' => (int) Meal::where('day', $day->toDateString())->sum('kcal'),
                'sets' => WorkoutSet::where('day', $day->toDateString())->count(),
                'targets' => HealthTarget::forPage(),
            ] : null,
            'budget' => (new MonthMoney($request->user(), $day))->forPage(),
        ]);
    }

    public function priority(Request $request, string $date): RedirectResponse
    {
        $day = $this->day($date)->toDateString();
        $data = $request->validate([
            'title' => ['sometimes', 'nullable', 'string', 'max:200'],
            'done' => ['sometimes', 'boolean'],
        ]);

        $priority = DayPriority::firstOrNew(['day' => $day]);

        if (array_key_exists('title', $data) && blank($data['title'])) {
            $priority->exists && $priority->delete();

            return back();
        }

        abort_unless($priority->exists || isset($data['title']), 404);
        $priority->fill($data)->save();

        return back();
    }

    private function day(string $date): CarbonImmutable
    {
        abort_unless(CarbonImmutable::hasFormat($date, 'Y-m-d'), 404);
        $day = CarbonImmutable::createFromFormat('!Y-m-d', $date);
        abort_unless($day->toDateString() === $date && $day->year >= 2000 && $day->year <= 2100, 404);

        return $day;
    }

    /**
     * A day shows the tasks due then and the ones finished then. Today also
     * carries forward whatever is still open from earlier days.
     *
     * @return Builder<Task>
     */
    private function tasksFor(CarbonImmutable $day, CarbonImmutable $today): Builder
    {
        $date = $day->toDateString();

        return Task::where(function (Builder $query) use ($date, $day, $today): void {
            $query->where('due_on', $date)->orWhere('done_on', $date);

            if ($day->toDateString() === $today->toDateString()) {
                $query->orWhere(fn (Builder $late) => $late->whereNull('done_on')->where('due_on', '<', $date));
            }
        });
    }

    /** @return list<array{date: string, done: int, total: int}> Monday to Sunday around the day shown */
    private function week(CarbonImmutable $day, CarbonImmutable $today): array
    {
        $monday = $day->startOfWeek(CarbonImmutable::MONDAY);
        $range = [$monday->toDateString(), $monday->addDays(6)->toDateString()];

        $goals = DayGoal::whereBetween('day', $range)->get(['day', 'done']);
        $priorities = DayPriority::whereBetween('day', $range)->get(['day', 'done']);
        $tasks = Task::where(function (Builder $query) use ($range): void {
            $query->whereBetween('due_on', $range)->orWhereBetween('done_on', $range)->orWhereNull('done_on');
        })->get(['due_on', 'done_on']);

        $week = [];

        for ($i = 0; $i < 7; $i++) {
            $date = $monday->addDays($i)->toDateString();
            $isToday = $date === $today->toDateString();
            $own = $goals->concat($priorities)->filter(fn ($item) => $item->day->toDateString() === $date);
            $due = $tasks->filter(function (Task $task) use ($date, $isToday): bool {
                $dueOn = $task->due_on?->toDateString();

                return $dueOn === $date
                    || $task->done_on?->toDateString() === $date
                    || ($isToday && $task->done_on === null && $dueOn !== null && $dueOn < $date);
            });

            $week[] = [
                'date' => $date,
                'done' => $own->where('done', true)->count() + $due->whereNotNull('done_on')->count(),
                'total' => $own->count() + $due->count(),
            ];
        }

        return $week;
    }
}
