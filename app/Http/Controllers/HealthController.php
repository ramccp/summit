<?php

namespace App\Http\Controllers;

use App\Models\HealthDay;
use App\Models\HealthPlan;
use App\Models\HealthTarget;
use App\Models\Meal;
use App\Models\PlanItem;
use App\Models\WorkoutSet;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class HealthController extends Controller
{
    public function show(Request $request, ?string $date = null): Response
    {
        $day = $this->day($request, $date);
        $plan = HealthPlan::inForce('diet', $day);

        return Inertia::render('health/day', [
            'date' => $day->toDateString(),
            'today' => $request->user()->today()->toDateString(),
            'day' => $this->record($day),
            'lastWeight' => HealthDay::whereNotNull('weight')->where('day', '<=', $day->toDateString())->orderByDesc('day')->value('weight'),
            'targets' => HealthTarget::forPage(),
            'meals' => Meal::where('day', $day->toDateString())->orderBy('id')->get()->map->forPage()->values(),
            'plan' => $plan?->forPage($day),
            'known' => $this->knownFoods(),
        ]);
    }

    /** Water, steps and weight. Only what is sent is changed. */
    public function update(Request $request, string $date): RedirectResponse
    {
        $day = $this->day($request, $date);
        $data = $request->validate([
            'water' => ['sometimes', 'required', 'integer', 'min:0', 'max:20000'],
            'steps' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:200000'],
            'weight' => ['sometimes', 'nullable', 'numeric', 'min:20', 'max:400'],
        ], ['weight.*' => 'Enter your weight in kilograms, like 68.5.', 'steps.*' => 'Enter a number of steps, like 6500.']);

        if (isset($data['weight'])) {
            $data['weight'] = (int) round($data['weight'] * 1000);
        }

        HealthDay::updateOrCreate(['day' => $day->toDateString()], $data);

        return back();
    }

    public function targets(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'water' => ['required', 'integer', 'min:250', 'max:10000'],
            'steps' => ['required', 'integer', 'min:100', 'max:100000'],
            'kcal' => ['nullable', 'integer', 'min:800', 'max:8000'],
            'protein' => ['nullable', 'integer', 'min:10', 'max:500'],
            'weight' => ['nullable', 'numeric', 'min:20', 'max:400'],
        ]);
        $data['protein'] = isset($data['protein']) ? $data['protein'] * 10 : null;
        $data['weight'] = isset($data['weight']) ? (int) round($data['weight'] * 1000) : null;

        (HealthTarget::first() ?? new HealthTarget)->fill($data)->save();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Targets saved.']);

        return back();
    }

    public function eat(Request $request, string $date): RedirectResponse
    {
        $day = $this->day($request, $date);
        $data = $request->validate([
            'slot' => ['required', Rule::in(Meal::SLOTS)],
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.name' => ['required', 'string', 'max:120'],
            'items.*.qty' => ['required', 'numeric', 'gt:0', 'max:99999'],
            'items.*.unit' => ['required', 'string', 'max:20'],
            'items.*.kcal' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'items.*.protein' => ['nullable', 'integer', 'min:0', 'max:10000'],
        ]);

        DB::transaction(fn () => array_map(
            fn (array $item) => Meal::create([...$item, 'slot' => $data['slot'], 'day' => $day->toDateString()]),
            $data['items'],
        ));

        return back();
    }

    /** Tick a food from the plan. The amounts come from the plan itself, and a second tick changes nothing. */
    public function eatPlanned(Request $request, string $date, PlanItem $item): RedirectResponse
    {
        $day = $this->day($request, $date);
        abort_unless($item->slot !== null, 404);

        Meal::firstOrCreate(
            ['day' => $day->toDateString(), 'plan_item_id' => $item->id],
            ['slot' => $item->slot, 'name' => $item->name, 'qty' => $item->qty ?? 1, 'unit' => $item->unit ?? 'serving', 'kcal' => $item->kcal, 'protein' => $item->protein],
        );

        return back();
    }

    public function uneat(Meal $meal): RedirectResponse
    {
        $meal->delete();

        return back();
    }

    public function progress(Request $request): Response
    {
        $today = $request->user()->today();
        $days = in_array((int) $request->query('days'), [30, 90, 365], true) ? (int) $request->query('days') : 30;
        $from = $today->subDays($days - 1)->toDateString();
        $range = [$from, $today->toDateString()];

        $food = Meal::whereBetween('day', $range)->groupBy('day')->toBase()
            ->selectRaw('day, sum(kcal) as kcal, sum(protein) as protein')->get()->keyBy(fn ($row) => substr($row->day, 0, 10));
        $sets = WorkoutSet::whereBetween('day', $range)->orderBy('day')->orderBy('id')->get();

        return Inertia::render('health/progress', [
            'today' => $today->toDateString(),
            'days' => $days,
            'targets' => HealthTarget::forPage(),
            'planKcal' => (int) HealthPlan::inForce('diet', $today)?->itemsFor($today)->sum('kcal') ?: null,
            'records' => HealthDay::whereBetween('day', $range)->orderBy('day')->get()
                ->map(fn (HealthDay $day) => ['day' => $day->day->toDateString(), ...$day->only(['water', 'steps', 'weight'])])->values(),
            'food' => (object) $food->map(fn ($row) => ['kcal' => (int) $row->kcal, 'protein' => (int) $row->protein])->all(),
            'trained' => $sets->map(fn (WorkoutSet $set) => $set->day->toDateString())->unique()->values(),
            // The heaviest set of each exercise on each day it was done.
            'lifts' => $sets->groupBy(fn (WorkoutSet $set) => mb_strtolower($set->exercise))->map(fn ($all) => [
                'name' => $all->last()->exercise,
                'days' => $all->groupBy(fn (WorkoutSet $set) => $set->day->toDateString())->map(function ($sets, string $day): array {
                    $best = $sets->sortBy([['weight', 'desc'], ['reps', 'desc']])->first();

                    return ['day' => $day, 'weight' => $best->weight, 'reps' => $best->reps];
                })->values(),
            ])->sortByDesc(fn (array $lift) => count($lift['days']))->values(),
        ]);
    }

    /** @return array{water: int, steps: int|null, weight: int|null} */
    private function record(CarbonImmutable $day): array
    {
        $record = HealthDay::firstWhere('day', $day->toDateString());

        return ['water' => $record->water ?? 0, 'steps' => $record?->steps, 'weight' => $record?->weight];
    }

    /**
     * The calories this member last used for each food, so a food typed once
     * with its calories never needs them again.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function knownFoods(): Collection
    {
        return Meal::whereNotNull('kcal')->orderByDesc('id')->limit(400)->get(['name', 'qty', 'unit', 'kcal', 'protein'])
            ->unique(fn (Meal $meal) => mb_strtolower($meal->name))
            ->map->only(['name', 'qty', 'unit', 'kcal', 'protein'])->values();
    }

    private function day(Request $request, ?string $date): CarbonImmutable
    {
        return self::pastDay($request, $date);
    }

    /** Health is a record of what happened, so it stops at today. */
    public static function pastDay(Request $request, ?string $date): CarbonImmutable
    {
        $today = $request->user()->today();

        if ($date === null) {
            return $today;
        }

        abort_unless(CarbonImmutable::hasFormat($date, 'Y-m-d'), 404);
        $day = CarbonImmutable::createFromFormat('!Y-m-d', $date);
        abort_unless($day->toDateString() === $date && $day->year >= 2000 && $day->lte($today), 404);

        return $day;
    }
}
