<?php

namespace App\Http\Controllers;

use App\Models\HealthPlan;
use App\Models\Meal;
use App\Models\PlanItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class HealthPlanController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('health/plans', [
            'today' => $request->user()->today()->toDateString(),
            'plans' => HealthPlan::with('items')->orderByDesc('starts_on')->orderByDesc('id')->get()->map(fn (HealthPlan $plan) => [
                ...$plan->only(['id', 'kind', 'title']),
                'starts_on' => $plan->starts_on->toDateString(),
                'ends_on' => $plan->ends_on->toDateString(),
                'hasFile' => $plan->file !== null,
                'items' => $plan->items->map->forPage()->values(),
            ]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $file = $request->file('file')?->store("plans/{$request->user()->id}", 'local') ?: null;

        DB::transaction(function () use ($data, $file): void {
            $plan = HealthPlan::create([...$data['plan'], 'file' => $file]);
            $plan->items()->createMany($data['items']);
        });

        return $this->done('Plan saved.');
    }

    /**
     * New lines replace the old ones. A food already ticked keeps what was eaten,
     * and stays tied to its line so it cannot be ticked, and counted, twice.
     */
    public function update(Request $request, HealthPlan $plan): RedirectResponse
    {
        $data = $this->validated($request, $plan);

        DB::transaction(function () use ($data, $plan): void {
            $plan->update($data['plan']);
            $line = fn (PlanItem $item) => mb_strtolower("{$item->weekday}|{$item->slot}|{$item->name}");
            $old = $plan->items()->get();
            $new = $plan->items()->createMany($data['items'])->keyBy($line);

            foreach ($old as $item) {
                if ($same = $new->get($line($item))) {
                    Meal::where('plan_item_id', $item->id)->update(['plan_item_id' => $same->id]);
                }

                $item->delete();
            }
        });

        return $this->done('Plan saved.');
    }

    public function destroy(HealthPlan $plan): RedirectResponse
    {
        $plan->delete();

        return $this->done('Plan deleted. What you logged is kept.');
    }

    public function file(HealthPlan $plan): StreamedResponse
    {
        abort_unless($plan->file && Storage::disk('local')->exists($plan->file), 404);

        return Storage::disk('local')->response($plan->file, headers: [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /** @return array{plan: array<string, mixed>, items: list<array<string, mixed>>} */
    private function validated(Request $request, ?HealthPlan $plan = null): array
    {
        // The items travel as JSON, because a form with a file cannot carry a long nested list.
        $request->merge(['items' => json_decode((string) $request->input('items'), true)]);
        $kind = $plan->kind ?? $request->input('kind');

        $data = $request->validate([
            'kind' => [Rule::requiredIf($plan === null), Rule::in(['diet', 'workout'])],
            'title' => ['required', 'string', 'max:80'],
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'ends_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
            'file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf,xlsx,csv,txt', 'max:5120'],
            'items' => ['required', 'array', 'min:1', 'max:400'],
            'items.*.weekday' => ['nullable', 'integer', 'between:1,7'],
            'items.*.name' => ['required', 'string', 'max:120'],
            'items.*.slot' => [Rule::requiredIf($kind === 'diet'), 'nullable', Rule::in(Meal::SLOTS)],
            'items.*.qty' => ['nullable', 'numeric', 'gt:0', 'max:99999'],
            'items.*.unit' => ['nullable', 'string', 'max:20'],
            'items.*.kcal' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'items.*.protein' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'items.*.sets' => ['nullable', 'integer', 'between:1,50'],
            'items.*.reps' => ['nullable', 'string', 'max:20'],
            'items.*.weight' => ['nullable', 'integer', 'min:0', 'max:1000000'],
        ], [
            'items.required' => 'Add at least one line to the plan.',
            'ends_on.after_or_equal' => 'The end date must be after the start date.',
            'file.uploaded' => 'That file is too big to upload. Use one under 2 MB.',
            'file.max' => 'Use a file under 5 MB.',
            'file.mimes' => 'Use a PDF, photo, Excel, CSV or text file.',
        ]);

        $fields = $kind === 'diet'
            ? ['weekday', 'name', 'slot', 'qty', 'unit', 'kcal', 'protein']
            : ['weekday', 'name', 'sets', 'reps', 'weight'];

        return [
            'plan' => ['kind' => $kind, ...collect($data)->only(['title', 'starts_on', 'ends_on'])->all()],
            'items' => array_map(fn (array $item) => collect($item)->only($fields)->all(), array_values($data['items'])),
        ];
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
