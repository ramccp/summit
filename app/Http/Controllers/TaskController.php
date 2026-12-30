<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('tasks', [
            'today' => $request->user()->today()->toDateString(),
            'open' => Task::whereNull('done_on')
                ->orderByRaw('due_on is null, due_on')->orderBy('id')->get()->map->forPage()->values(),
            'done' => Task::whereNotNull('done_on')
                ->orderByDesc('done_on')->orderByDesc('updated_at')->limit(50)->get()->map->forPage()->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Task::create($request->validate([
            'title' => ['required', 'string', 'max:200'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'due_on' => ['nullable', 'date_format:Y-m-d'],
        ]));

        return back();
    }

    public function update(Request $request, Task $task): RedirectResponse
    {
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'due_on' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'done' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('done', $data)) {
            // Finished on the member's own calendar day, not the server's.
            $data['done_on'] = $data['done']
                ? ($task->done_on ?? $request->user()->today()->toDateString())
                : null;
            unset($data['done']);
        }

        $task->update($data);

        return back();
    }

    public function destroy(Task $task): RedirectResponse
    {
        $task->delete();

        return back();
    }
}
