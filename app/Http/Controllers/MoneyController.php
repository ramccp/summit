<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\Budget;
use App\Models\Category;
use App\Models\Entry;
use App\Rules\Rupees;
use App\Support\Money;
use App\Support\MonthMoney;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class MoneyController extends Controller
{
    public function show(Request $request, ?string $month = null): Response
    {
        $today = $request->user()->today();
        $first = $month === null ? $today->startOfMonth() : $this->month($month);
        $money = new MonthMoney($request->user(), $first);

        return Inertia::render('money', [
            'month' => $first->format('Y-m'),
            'today' => $today->toDateString(),
            'totals' => $money->forPage(),
            'budgets' => $money->budgets,
            'limits' => (object) Budget::inForce($first->format('Y-m')),
            'accounts' => $this->accounts()->where('archived', false)->values(),
            'entries' => Entry::whereBetween('happened_on', [$first->toDateString(), $first->endOfMonth()->toDateString()])
                ->orderByDesc('happened_on')->orderByDesc('id')->get()->map->forPage()->values(),
        ]);
    }

    public function budgets(Request $request, string $month): RedirectResponse
    {
        $key = $this->month($month)->format('Y-m');
        $data = $request->validate([
            'limits' => ['required', 'array', 'max:200'],
            'limits.*' => ['nullable', new Rupees(allowZero: true)],
        ]);
        $current = Budget::inForce($key);
        $mine = Category::where('kind', 'expense')->pluck('id');

        DB::transaction(function () use ($data, $current, $mine, $key): void {
            foreach ($mine as $id) {
                if (! array_key_exists($id, $data['limits'])) {
                    continue;
                }

                $amount = Money::paise((string) ($data['limits'][$id] ?? '0'));

                if ($amount !== ($current[$id] ?? 0)) {
                    Budget::updateOrCreate(['category_id' => $id, 'month' => $key], ['amount' => $amount]);
                }
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Budget saved.']);

        return back();
    }

    public function setup(): Response
    {
        return Inertia::render('money-setup', [
            'accounts' => $this->accounts()->values(),
            'categories' => Category::orderBy('id')->get(['id', 'name', 'kind', 'icon', 'archived']),
        ]);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function accounts(): Collection
    {
        return Account::withBalances(Account::orderBy('id')->get())
            ->map->only(['id', 'name', 'kind', 'opening', 'balance', 'archived']);
    }

    private function month(string $month): CarbonImmutable
    {
        abort_unless(preg_match('/^20\d\d-(0[1-9]|1[0-2])$/', $month) === 1, 404);

        return CarbonImmutable::createFromFormat('!Y-m', $month);
    }
}
