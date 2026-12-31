<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Rules\Rupees;
use App\Support\Money;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class AccountController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        Account::create($this->validated($request));

        return $this->done('Account added.');
    }

    public function update(Request $request, Account $account): RedirectResponse
    {
        $account->update($this->validated($request));

        return $this->done('Account saved.');
    }

    /** An account with history is put away, not deleted, so old months stay correct. */
    public function destroy(Account $account): RedirectResponse
    {
        $others = Account::where('archived', false)->whereKeyNot($account->id)->exists();

        if (! $others) {
            throw ValidationException::withMessages(['account' => 'Keep at least one account.']);
        }

        if (! $account->isUsed()) {
            $account->delete();

            return $this->done('Account deleted.');
        }

        $balance = Account::withBalances(Account::whereKey($account->id)->get())->first()?->getAttribute('balance');

        if ($balance !== 0) {
            throw ValidationException::withMessages([
                'account' => "{$account->name} still shows ".Money::show($balance).'. Move the money so it reads zero, then remove it.',
            ]);
        }

        $account->update(['archived' => true]);

        return $this->done('Account removed. Its past entries are kept.');
    }

    public function restore(Account $account): RedirectResponse
    {
        $account->update(['archived' => false]);

        return $this->done('Account is back.');
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'kind' => ['required', Rule::in(Account::KINDS)],
            'opening' => ['nullable', new Rupees(allowZero: true, allowMinus: true)],
        ]);
        $data['opening'] = Money::paise((string) ($data['opening'] ?? '0'));

        return $data;
    }

    private function done(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
