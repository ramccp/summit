<?php

namespace App\Http\Controllers;

use App\Models\HealthPlan;
use App\Models\WorkoutSet;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GymController extends Controller
{
    public function show(Request $request, ?string $date = null): Response
    {
        $day = HealthController::pastDay($request, $date);
        $date = $day->toDateString();
        $shape = fn (WorkoutSet $set) => $set->only(['id', 'exercise', 'weight', 'reps']);

        // Each exercise's most recent earlier session, to beat or repeat.
        $before = WorkoutSet::where('day', '<', $date)->where('day', '>=', $day->subYear()->toDateString())
            ->orderByDesc('day')->orderBy('id')->get()
            ->groupBy(fn (WorkoutSet $set) => mb_strtolower($set->exercise))
            ->map(function ($sets) use ($shape): array {
                $last = $sets->first()->day->toDateString();

                return [
                    'name' => $sets->first()->exercise,
                    'day' => $last,
                    'sets' => $sets->filter(fn (WorkoutSet $set) => $set->day->toDateString() === $last)->map($shape)->values(),
                    'best' => $sets->max('weight'),
                ];
            });

        return Inertia::render('health/gym', [
            'date' => $date,
            'today' => $request->user()->today()->toDateString(),
            'plan' => HealthPlan::inForce('workout', $day)?->forPage($day),
            'sets' => WorkoutSet::where('day', $date)->orderBy('id')->get()->map($shape)->values(),
            'before' => (object) $before->all(),
        ]);
    }

    public function store(Request $request, string $date): RedirectResponse
    {
        $day = HealthController::pastDay($request, $date);
        $data = $request->validate([
            'exercise' => ['required', 'string', 'max:120'],
            'weight' => ['nullable', 'numeric', 'min:0', 'max:1000'],
            'reps' => ['required', 'integer', 'min:1', 'max:10000'],
        ], ['weight.*' => 'Enter the weight in kilograms, like 42.5.', 'reps.*' => 'Enter how many reps you did.']);

        WorkoutSet::create([
            'day' => $day->toDateString(),
            'exercise' => trim($data['exercise']),
            'weight' => (int) round(($data['weight'] ?? 0) * 1000),
            'reps' => $data['reps'],
        ]);

        return back();
    }

    public function destroy(WorkoutSet $set): RedirectResponse
    {
        $set->delete();

        return back();
    }
}
