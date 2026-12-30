# Summit

A private place to track your day: a top priority, goals, tasks and how the week is going. Money, habits, rent and loans come in later stages.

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

## Checks

`php artisan test`, `npm run check` and `npm run types:check`. To test on MySQL: `DB_CONNECTION=mysql DB_DATABASE=summit_test php artisan test`.
