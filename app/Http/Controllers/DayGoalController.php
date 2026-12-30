<?php

namespace App\Http\Controllers;

use App\Models\DayGoal;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class DayGoalController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        DayGoal::create($request->validate([
            'title' => ['required', 'string', 'max:200'],
            'day' => ['required', 'date_format:Y-m-d'],
        ]));

        return back();
    }

    public function update(Request $request, DayGoal $goal): RedirectResponse
    {
        $goal->update($request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'done' => ['sometimes', 'boolean'],
        ]));

        return back();
    }

    public function destroy(DayGoal $goal): RedirectResponse
    {
        $goal->delete();

        return back();
    }
}
