<?php

namespace App\Http\Controllers;

use App\Models\Entry;
use App\Models\Repeating;
use App\Rules\Rupees;
use App\Support\Dues;
use App\Support\Loan;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RepeatingController extends Controller
{
    public function index(Request $request, ?string $month = null): Response
    {
        $today = $request->user()->today();
        abort_unless($month === null || preg_match('/^20\d\d-(0[1-9]|1[0-2])$/', $month) === 1, 404);
        $first = $month === null ? $today->startOfMonth() : CarbonImmutable::parse("{$month}-01");
        $dues = new Dues($request->user());
        $yearStart = $today->startOfYear()->toDateString();

        return Inertia::render('bills', [
            'month' => $first->format('Y-m'),
            'today' => $today->toDateString(),
            'dues' => $dues->between($first, $first->endOfMonth()),
            // What was missed in earlier months is shown with the current one.
            'late' => $first->format('Y-m') === $today->format('Y-m') ? $dues->open($first->subDay()) : [],
            'repeating' => $dues->all->map(fn (Repeating $one) => [
                ...$one->only(['id', 'type', 'name', 'every', 'account_id', 'category_id', 'shared', 'person', 'deposit', 'stopped']),
                'starts_on' => $one->starts_on->toDateString(),
                'ends_on' => $one->ends_on?->toDateString(),
                'amount' => $one->type === 'card' ? ($dues->owed[$one->account_id] ?? 0) : $one->amountOn($today->toDateString()),
                'paidEver' => $one->payments->isNotEmpty(),
                'thisYear' => (int) $one->payments->filter(fn (Entry $entry) => $entry->happened_on->toDateString() >= $yearStart)->sum('amount'),
                'history' => array_slice($dues->of($one, $today->endOfMonth()->toDateString()), -12),
                'loan' => ($dues->loans[$one->id] ?? null)?->forPage(),
            ])->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        Repeating::create([...$data, 'amounts' => [$data['starts_on'] => $request->integer('paise')]]);

        return $this->done('Saved. It will show up when it is due.');
    }

    public function update(Request $request, Repeating $repeating): RedirectResponse
    {
        $data = $this->validated($request, $repeating);
        $amount = $request->integer('paise');

        if ($repeating->payments->isEmpty()) {
            $data['amounts'] = [$data['starts_on'] => $amount];
        } elseif ($repeating->type !== 'card' && $amount !== $repeating->amountOn($request->user()->today()->toDateString())) {
            $data['amounts'] = $this->raise($repeating, $amount, $request->user()->today()->startOfMonth()->toDateString());
        }

        $repeating->update($data);

        return $this->done('Changes saved.');
    }

    /** Something with payments is stopped, not deleted, so its history stays. */
    public function destroy(Repeating $repeating): RedirectResponse
    {
        if ($repeating->payments->isEmpty()) {
            $repeating->delete();

            return $this->done('Deleted.');
        }

        $repeating->update(['stopped' => true]);

        return $this->done('Stopped. What was paid is kept.');
    }

    /** Record a payment for one due date, or an extra payment towards a loan. */
    public function pay(Request $request, Repeating $repeating): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'due_on' => [$repeating->type === 'emi' ? 'nullable' : 'required', 'date_format:Y-m-d'],
            'amount' => ['required', new Rupees],
            'happened_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:'.$user->today()->toDateString()],
            'account_id' => ['required', 'integer', Rule::exists('accounts', 'id')->where('user_id', $user->id), ...($repeating->type === 'card' ? [Rule::notIn([$repeating->account_id])] : [])],
            'shared' => ['sometimes', 'boolean'],
        ], [
            'account_id.not_in' => 'Pick the account you paid the card from.',
            'happened_on.before_or_equal' => 'Pick today or an earlier day.', 'account_id.required' => 'Pick an account.',
        ]);
        $card = $repeating->type === 'card';
        $amount = (int) Money::paise((string) $data['amount']);
        $on = $data['due_on'] ?? null;

        DB::transaction(function () use ($user, $repeating, $data, $amount, $on, $card): void {
            // Two taps, or two phones, must not pay the same thing twice.
            Repeating::whereKey($repeating->id)->lockForUpdate()->first();
            $dues = new Dues($user);

            if ($on !== null) {
                $due = collect($dues->between(CarbonImmutable::parse($on), CarbonImmutable::parse($on)))->firstWhere('id', $repeating->id);
                abort_unless($due !== null, 404);

                if ($due['state'] === 'paid') {
                    throw ValidationException::withMessages(['amount' => 'This one is already settled.']);
                }
            } elseif ($amount > $dues->loans[$repeating->id]->balance) {
                throw ValidationException::withMessages(['amount' => 'That is more than what is left on the loan.']);
            }

            Entry::create([
                'kind' => $repeating->kind(), 'amount' => $amount, 'happened_on' => $data['happened_on'], 'account_id' => $data['account_id'],
                'to_account_id' => $card ? $repeating->account_id : null,
                'category_id' => $card ? null : $repeating->category_id, 'repeating_id' => $repeating->id, 'due_on' => $on,
                'note' => $repeating->name.($on === null ? ' extra payment' : ''),
                'group_id' => $repeating->type === 'bill' && ($data['shared'] ?? false) ? $user->group_id : null,
            ]);
            $repeating->update([
                // For a card this names the card, not where it was paid from.
                'account_id' => $card ? $repeating->account_id : $data['account_id'],
                'skipped' => array_values(array_diff($repeating->skipped ?? [], [$on])),
            ]);
        });

        return $this->done(Money::show($amount).($repeating->kind() === 'income' ? ' received' : ' paid').", {$repeating->name}.");
    }

    /** Nothing is due this time, such as rent for an empty house. Asking again undoes it. */
    public function skip(Request $request, Repeating $repeating): RedirectResponse
    {
        $on = $request->validate(['due_on' => ['required', 'date_format:Y-m-d']])['due_on'];
        $day = CarbonImmutable::parse($on);
        $due = collect((new Dues($request->user()))->between($day, $day))->firstWhere('id', $repeating->id);
        abort_unless($due !== null && $repeating->type !== 'emi' && $due['paid'] === 0, 404);
        $skipped = $repeating->skipped ?? [];
        $undo = in_array($on, $skipped, true);
        $repeating->update(['skipped' => $undo ? array_values(array_diff($skipped, [$on])) : [...$skipped, $on]]);

        return $this->done($undo ? 'It is due again.' : 'Skipped this time.');
    }

    /**
     * A new amount holds from the first due date this month that has no payment.
     *
     * @return array<string, int>
     */
    private function raise(Repeating $repeating, int $amount, string $since): array
    {
        $paid = $repeating->payments->map(fn (Entry $entry) => $entry->due_on?->toDateString())->filter()->all();

        for ($i = 0; ; $i++) {
            $due = $repeating->dueDate($i)->toDateString();

            if ($due >= $since && ! in_array($due, $paid, true)) {
                $before = array_filter($repeating->amounts, fn (string $from) => $from < $due, ARRAY_FILTER_USE_KEY);

                return [...$before, $due => $amount];
            }
        }
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Repeating $repeating = null): array
    {
        $user = $request->user();
        $type = $repeating->type ?? $request->input('type');
        $loan = $type === 'emi';
        $card = $type === 'card';
        $kind = in_array($type, ['rent', 'income'], true) ? 'income' : 'expense';
        // Payments are tied to due dates, so those dates cannot move once one is made.
        $fixed = $repeating?->payments->isNotEmpty() ?? false;
        $earliest = $user->today()->startOfMonth()->subMonth()->toDateString();

        $data = $request->validate([
            'type' => [Rule::requiredIf($repeating === null), Rule::in(Repeating::TYPES)],
            'name' => ['required', 'string', 'max:80'],
            'amount' => [Rule::excludeIf($card), 'required', new Rupees],
            'every' => ['required', Rule::in($loan || $card || $type === 'rent' ? ['month'] : array_keys(Repeating::EVERY))],
            'starts_on' => ['required', 'date_format:Y-m-d', ...($repeating && $request->input('starts_on') === $repeating->starts_on->toDateString() ? [] : ["after_or_equal:{$earliest}", 'before:2100-01-01'])],
            'ends_on' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:starts_on', 'before:2100-01-01'],
            'account_id' => [Rule::requiredIf($card), 'nullable', 'integer', Rule::exists('accounts', 'id')->where('user_id', $user->id)->where(fn ($query) => $card ? $query->where('kind', 'card') : $query)],
            'category_id' => [Rule::excludeIf($card), 'required', 'integer', Rule::exists('categories', 'id')->where('user_id', $user->id)->where('kind', $kind)],
            'shared' => ['sometimes', 'boolean'],
            'person' => ['nullable', 'string', 'max:80'],
            'deposit' => ['nullable', new Rupees(allowZero: true)],
            'principal' => [Rule::requiredIf($loan), 'nullable', new Rupees],
            'rate' => [Rule::requiredIf($loan), 'nullable', 'numeric', 'min:0', 'max:60'],
        ], [
            'starts_on.after_or_equal' => 'Use the next due date, or one from last month at the earliest.',
            'ends_on.after_or_equal' => 'The end must be after the first due date.',
            'principal.required' => 'Enter what is still owed on the loan.',
            'rate.*' => 'Enter the yearly interest rate, like 8.5.',
            'account_id.required' => 'Pick the credit card.',
            'category_id.required' => 'Pick a category.',
        ]);

        if ($repeating && $fixed && ($data['starts_on'] !== $repeating->starts_on->toDateString() || $data['every'] !== $repeating->every)) {
            throw ValidationException::withMessages(['starts_on' => 'Dates cannot change after a payment. Stop this one and add a new one.']);
        }

        $amount = $card ? 0 : (int) Money::paise((string) $data['amount']);
        $data['deposit'] = $type === 'rent' && isset($data['deposit']) ? Money::paise((string) $data['deposit']) : null;
        $data['principal'] = $loan ? Money::paise((string) $data['principal']) : null;
        $data['rate'] = $loan ? (int) round($data['rate'] * 100) : null;
        $data['ends_on'] = $loan ? null : ($data['ends_on'] ?? null);
        $data['shared'] = $type === 'bill' && ($data['shared'] ?? false);
        $data['type'] = $type;

        if ($loan && Loan::finish((int) $data['principal'], $data['rate'], $amount) === null) {
            throw ValidationException::withMessages(['amount' => 'This EMI is too small to ever clear the loan. Check the amount, balance and rate.']);
        }

        unset($data['amount']);
        $request->merge(['paise' => $amount]);

        return $data;
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
