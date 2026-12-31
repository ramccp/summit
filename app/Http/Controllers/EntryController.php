<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\Category;
use App\Models\Entry;
use App\Models\User;
use App\Rules\Rupees;
use App\Support\GroupMonth;
use App\Support\Money;
use App\Support\MonthMoney;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EntryController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $entry = Entry::create($this->validated($request));
        Inertia::flash('toast', ['type' => 'success', 'message' => $this->saved($request->user(), $entry)]);

        return back();
    }

    public function update(Request $request, Entry $entry): RedirectResponse
    {
        $entry->update($this->validated($request, $entry));
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Entry saved.']);

        return back();
    }

    public function destroy(Entry $entry): RedirectResponse
    {
        $entry->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Entry deleted.']);

        return back();
    }

    /** Bills live outside the public folder and are only ever sent to their owner. */
    public function bill(Entry $entry): StreamedResponse
    {
        abort_unless($entry->bill && Storage::disk('local')->exists($entry->bill), 404);

        return Storage::disk('local')->response($entry->bill, headers: [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Entry $entry = null): array
    {
        $user = $request->user();
        $kind = $request->input('kind');
        $mine = fn (string $table) => Rule::exists($table, 'id')->where('user_id', $user->id);

        $data = $request->validate([
            'kind' => ['required', Rule::in(Entry::KINDS)],
            'amount' => ['required', new Rupees],
            'happened_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:'.$user->today()->toDateString()],
            'account_id' => ['required', 'integer', $mine('accounts')],
            'to_account_id' => [Rule::requiredIf($kind === 'transfer'), 'nullable', 'integer', 'different:account_id', $mine('accounts')],
            'category_id' => [
                Rule::requiredIf($kind !== 'transfer'), 'nullable', 'integer',
                $mine('categories')->where('kind', $kind === 'income' ? 'income' : 'expense'),
            ],
            'note' => ['nullable', 'string', 'max:300'],
            'bill' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'remove_bill' => ['sometimes', 'boolean'],
            'shared' => ['sometimes', 'boolean'],
        ], [
            'happened_on.before_or_equal' => 'Pick today or an earlier day.',
            'account_id.required' => 'Pick an account.',
            'to_account_id.required' => 'Pick where the money went.',
            'to_account_id.different' => 'Pick two different accounts.',
            'category_id.required' => 'Pick a category.',
            'bill.uploaded' => 'That file is too big to upload. Use one under 2 MB.',
            'bill.max' => 'Use a file under 5 MB.',
            'bill.mimes' => 'Use a photo or a PDF.',
        ]);

        $removeBill = $data['remove_bill'] ?? false;
        unset($data['remove_bill'], $data['bill']);

        $data['amount'] = Money::paise((string) $data['amount']);
        $data[$kind === 'transfer' ? 'category_id' : 'to_account_id'] = null;

        // The group always comes from the member's own account, never from the form.
        if ($kind !== 'expense') {
            $data['group_id'] = null;
        } elseif (isset($data['shared'])) {
            $data['group_id'] = $data['shared'] ? ($entry?->group_id ?? $user->group_id) : null;
        }

        unset($data['shared']);

        if ($request->hasFile('bill')) {
            $data['bill'] = $request->file('bill')->store("bills/{$user->id}", 'local') ?: null;
        } elseif ($removeBill && $entry) {
            $data['bill'] = null;
        }

        return $data;
    }

    private function saved(User $user, Entry $entry): string
    {
        $amount = Money::show($entry->amount);

        if ($entry->kind === 'transfer') {
            return "{$amount} moved to ".Account::find($entry->to_account_id)?->name.'.';
        }

        $category = Category::find($entry->category_id)?->name;

        if ($entry->kind === 'income') {
            return "{$amount} received, {$category}.";
        }

        $month = $entry->happened_on->startOfMonth();
        $left = (new MonthMoney($user, $month))->leftIn($entry->category_id);

        return "{$amount} spent on {$category}.".$this->groupLeft($user, $entry).match (true) {
            $left === null => '',
            $left < 0 => ' '.Money::show(-$left)." over the {$month->format('F')} limit.",
            default => ' '.Money::show($left)." left for {$month->format('F')}.",
        };
    }

    private function groupLeft(User $user, Entry $entry): string
    {
        if (! $entry->group_id || ! $user->group) {
            return '';
        }

        $totals = (new GroupMonth($user->group, $user, $entry->happened_on))->totals();

        return match (true) {
            $totals['cap'] === 0 => " Shared with {$user->group->name}.",
            $totals['left'] < 0 => " {$user->group->name} is ".Money::show(-$totals['left']).' over its cap.',
            default => " {$user->group->name} has ".Money::show($totals['left']).' left.',
        };
    }
}
