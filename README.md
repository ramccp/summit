# Summit

A private place to track your day and your money: a top priority, goals, tasks, expenses, income, accounts and monthly budgets. Rent, loans, habits and long goals come in later stages.

On Today, one line takes anything: `250 dosa` is an expense, `call the plumber tomorrow` is a task.

Laravel 13, Inertia 3, React 19, Tailwind 4. Needs PHP 8.3 and Node 22 or later.

## Run it

```
composer setup
php artisan summit:owner-link
php artisan serve --port=8010
```

The second command prints a one-time link that creates the owner account. The owner invites everyone else from Settings, Members. Open sign-up exists but is off until the owner switches it on.

## Privacy

Models that hold a member's records use `App\Models\Concerns\BelongsToUser`, which limits every query to the signed-in member. Someone else's record is a 404, for the owner too. `tests/Feature/PrivacyTest.php` checks this; every new model with member data needs the trait and a case there.

## Money

Every amount is stored in whole paise (`App\Support\Money`). Moving money between accounts, including paying off a card, is not spending. A budget limit holds from its month onward until a later month changes it. Bill photos are kept in `storage/app/private/bills` and only sent to their owner; phone photos are made smaller in the browser first. PHP's `upload_max_filesize` limits PDF bills.

## Groups

Up to five people can share one monthly cap. An expense is stored once, on the member who paid; sharing it sets `entries.group_id`, so it counts in their own spending and off the cap. `App\Support\GroupMonth` is the only code that reads across members, and it returns only shared expenses, without the account or the bill. `tests/Feature/GroupTest.php` checks this.

## Rent, EMIs and bills

`repeatings` says what is due and when; nothing is recorded until the member marks it paid. A payment is an ordinary entry with `repeating_id` and the `due_on` it settles, so it is counted once, and deleting the entry makes the date due again. `App\Support\Dues` works out every date's state and `App\Support\Loan` works out a loan from what was really paid. A credit card bill is paid with a transfer, never an expense, because each purchase on the card was already counted.

## Health

Water, steps, body weight, food, gym sets, and diet and workout plans that run between two dates. Plan files are read in the browser (`resources/js/lib/read-file.ts`), so they go to no outside service; `plan-text.ts` turns the text into days, meals and exercises, and the member checks it before saving. Calories come from a small table of typical values in `foods.ts` and are estimates. A food it does not know is never guessed: the member types its calories once and they are remembered.

## Checks

`php artisan test`, `npm test`, `npm run check` and `npm run types:check`. To test on MySQL: `DB_CONNECTION=mysql DB_DATABASE=summit_test php artisan test`.
