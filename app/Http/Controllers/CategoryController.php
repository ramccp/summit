<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Entry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class CategoryController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        Category::create($request->validate([
            ...$this->rules(),
            'kind' => ['required', Rule::in(['expense', 'income'])],
        ]));

        return $this->done('Category added.');
    }

    public function update(Request $request, Category $category): RedirectResponse
    {
        $category->update($request->validate($this->rules()));

        return $this->done('Category saved.');
    }

    /** A category with history is put away, not deleted, so old months stay correct. */
    public function destroy(Category $category): RedirectResponse
    {
        if (Entry::where('category_id', $category->id)->exists()) {
            $category->update(['archived' => true]);

            return $this->done('Category removed. Its past entries are kept.');
        }

        $category->delete();

        return $this->done('Category deleted.');
    }

    public function restore(Category $category): RedirectResponse
    {
        $category->update(['archived' => false]);

        return $this->done('Category is back.');
    }

    /** @return array<string, mixed> */
    private function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:60'],
            'icon' => ['required', Rule::in(Category::ICONS)],
        ];
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
