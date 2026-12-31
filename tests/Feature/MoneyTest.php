<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Budget;
use App\Models\Category;
use App\Models\Entry;
use App\Models\User;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MoneyTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Account $cash;

    private Account $bank;

    private Category $food;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(CarbonImmutable::parse('2027-01-22 09:00', 'Asia/Kolkata'));
        $this->user = User::factory()->create();
        $this->actingAs($this->user);
        $this->cash = Account::firstWhere('kind', 'cash');
        $this->bank = Account::firstWhere('kind', 'bank');
        $this->food = Category::firstWhere('name', 'Groceries');
    }

    private function add(array $with = [])
    {
        return $this->post(route('entries.store'), [
            'kind' => 'expense', 'amount' => '250', 'happened_on' => '2027-01-22',
            'account_id' => $this->cash->id, 'category_id' => $this->food->id, ...$with,
        ]);
    }

    private function balance(Account $account): int
    {
        return Account::withBalances(Account::whereKey($account->id)->get())->first()->balance;
    }

    public function test_amounts_are_read_and_shown_exactly()
    {
        foreach (['250' => 25000, '1,250.50' => 125050, '99.5' => 9950, '0.07' => 7, '-40' => -4000, '₹ 1,00,000' => 10000000] as $typed => $paise) {
            $this->assertSame($paise, Money::paise((string) $typed));
        }

        foreach (['', 'abc', '1.234', '1e5', '.', '12345678901', "5\n"] as $typed) {
            $this->assertNull(Money::paise($typed), "accepted: {$typed}");
        }

        foreach ([0 => '₹0', 7 => '₹0.07', 99900 => '₹999', 12345650 => '₹1,23,456.50', 1000000000 => '₹1,00,00,000', -150000 => '-₹1,500'] as $paise => $text) {
            $this->assertSame($text, Money::show($paise));
        }
    }

    public function test_a_new_member_can_add_an_expense_straight_away()
    {
        $this->add(['amount' => '1,250.50', 'note' => 'Rice'])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('entries', ['user_id' => $this->user->id, 'amount' => 125050, 'note' => 'Rice', 'to_account_id' => null]);
        $this->assertSame(-125050, $this->balance($this->cash));
    }

    public function test_balances_follow_every_kind_of_entry()
    {
        $this->bank->update(['opening' => 1000000]);
        $this->add(['kind' => 'income', 'amount' => '500', 'account_id' => $this->bank->id, 'category_id' => Category::firstWhere('kind', 'income')->id])->assertSessionHasNoErrors();
        $this->add(['kind' => 'transfer', 'amount' => '2000', 'account_id' => $this->bank->id, 'to_account_id' => $this->cash->id])->assertSessionHasNoErrors();
        $this->add(['amount' => '300.25']);

        $this->assertSame(1000000 + 50000 - 200000, $this->balance($this->bank));
        $this->assertSame(200000 - 30025, $this->balance($this->cash));

        // Moving money between your own accounts is not spending it.
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page
            ->where('totals.spent', 30025)->where('totals.received', 50000)->has('entries', 3));
        $this->assertNull(Entry::firstWhere('kind', 'transfer')->category_id);
    }

    public function test_bad_entries_are_refused()
    {
        $this->add(['amount' => '0'])->assertSessionHasErrors('amount');
        $this->add(['amount' => '-5'])->assertSessionHasErrors('amount');
        $this->add(['amount' => ['5']])->assertSessionHasErrors('amount');
        $this->add(['happened_on' => '2027-01-23'])->assertSessionHasErrors('happened_on');
        $this->add(['category_id' => null])->assertSessionHasErrors('category_id');
        $this->add(['category_id' => Category::firstWhere('kind', 'income')->id])->assertSessionHasErrors('category_id');
        $this->add(['kind' => 'transfer'])->assertSessionHasErrors('to_account_id');
        $this->add(['kind' => 'transfer', 'to_account_id' => $this->cash->id])->assertSessionHasErrors('to_account_id');
        $this->add(['kind' => 'gift'])->assertSessionHasErrors('kind');
        $this->assertSame(0, Entry::count());
    }

    public function test_changing_and_deleting_an_entry_changes_the_balance()
    {
        $this->add();
        $entry = Entry::first();
        $this->patch(route('entries.update', $entry), [
            'kind' => 'transfer', 'amount' => '100', 'happened_on' => '2027-01-20',
            'account_id' => $this->bank->id, 'to_account_id' => $this->cash->id, 'category_id' => $this->food->id,
        ])->assertSessionHasNoErrors();
        $this->assertSame(10000, $this->balance($this->cash));
        $this->assertNull($entry->fresh()->category_id);

        $this->delete(route('entries.destroy', $entry));
        $this->assertSame(0, $this->balance($this->cash));
    }

    public function test_budget_shows_what_is_left_and_a_safe_amount_per_day()
    {
        $fuel = Category::firstWhere('name', 'Fuel');
        $this->put(route('budgets.update', '2027-01'), ['limits' => [$this->food->id => '5,000', $fuel->id => '']])->assertSessionHasNoErrors();
        $this->add(['amount' => '1000']);
        $this->add(['amount' => '700', 'category_id' => $fuel->id]);
        $this->add(['amount' => '900', 'happened_on' => '2026-12-31']);

        // 22 January: ten days left counting today. Fuel has no limit, so it is not part of "left".
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page
            ->where('totals.limit', 500000)->where('totals.left', 400000)->where('totals.spent', 170000)
            ->where('totals.daysLeft', 10)->where('totals.perDay', 40000)
            ->has('budgets', 2)->where('budgets.0.spent', 100000)->where('budgets.1.limit', 0));

        // Overspent never suggests a negative amount.
        $this->add(['amount' => '4500']);
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page->where('totals.left', -50000)->where('totals.perDay', 0));
    }

    public function test_a_limit_carries_forward_until_it_is_changed_and_leaves_the_past_alone()
    {
        $set = fn (string $month, string $limit) => $this->put(route('budgets.update', $month), ['limits' => [$this->food->id => $limit]]);
        $set('2027-01', '5000');
        $set('2027-03', '6000');
        $set('2027-02', '5000');

        $limit = fn (string $month) => Budget::inForce($month)[$this->food->id] ?? 0;
        $this->assertSame([0, 500000, 500000, 600000, 600000], array_map($limit, ['2026-12', '2027-01', '2027-02', '2027-03', '2027-09']));
        $this->assertSame(2, Budget::count());

        $set('2027-04', '0');
        $this->get(route('money', '2027-05'))->assertInertia(fn (Assert $page) => $page->where('totals.limit', 0)->where('totals.perDay', null));
    }

    public function test_used_accounts_and_categories_are_put_away_instead_of_deleted()
    {
        $this->add();
        $this->delete(route('accounts.destroy', $this->cash))->assertSessionHasErrors('account');
        $this->cash->update(['opening' => 25000]);
        $this->delete(route('accounts.destroy', $this->cash))->assertSessionHasNoErrors();
        $this->delete(route('categories.destroy', $this->food));
        $this->assertTrue($this->cash->fresh()->archived && $this->food->fresh()->archived);
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page
            ->where('totals.spent', 25000)->where('budgets.0.name', 'Groceries')
            ->where('money.accounts', fn ($accounts) => collect($accounts)->firstWhere('id', $this->cash->id)['archived'] === true));

        // The last account has to stay; an unused category really goes.
        $this->delete(route('accounts.destroy', $this->bank))->assertSessionHasErrors('account');
        $fuel = Category::firstWhere('name', 'Fuel');
        $this->delete(route('categories.destroy', $fuel));
        $this->assertModelMissing($fuel);

        $this->put(route('accounts.restore', $this->cash));
        $this->assertFalse($this->cash->fresh()->archived);
    }

    public function test_a_bill_is_stored_privately_replaced_and_cleaned_up()
    {
        Storage::fake('local');
        $this->add(['bill' => UploadedFile::fake()->image('bill.jpg')])->assertSessionHasNoErrors();
        $entry = Entry::first();
        $first = $entry->bill;
        Storage::disk('local')->assertExists($first);
        $this->get(route('entries.bill', $entry))->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');

        $same = ['kind' => 'expense', 'amount' => '250', 'happened_on' => '2027-01-22', 'account_id' => $this->cash->id, 'category_id' => $this->food->id];
        $this->patch(route('entries.update', $entry), $same);
        $this->assertSame($first, $entry->fresh()->bill);

        $this->post(route('entries.update', $entry), [...$same, '_method' => 'patch', 'bill' => UploadedFile::fake()->create('bill.pdf', 20, 'application/pdf')]);
        $second = $entry->fresh()->bill;
        Storage::disk('local')->assertMissing($first)->assertExists($second);

        $this->patch(route('entries.update', $entry), [...$same, 'remove_bill' => true]);
        Storage::disk('local')->assertMissing($second);
        $this->get(route('entries.bill', $entry))->assertNotFound();

        $this->add(['bill' => UploadedFile::fake()->create('page.html', 5, 'text/html')])->assertSessionHasErrors('bill');

        $this->add(['bill' => UploadedFile::fake()->image('b.jpg')]);
        $kept = Entry::latest('id')->first()->bill;
        $this->delete(route('profile.destroy'), ['password' => 'password']);
        Storage::disk('local')->assertMissing($kept);
        $this->assertDatabaseCount('entries', 0);
        $this->assertDatabaseCount('accounts', 0);
    }

    public function test_today_remembers_how_the_same_words_were_filed_last()
    {
        $fuel = Category::firstWhere('name', 'Fuel');
        $this->add(['note' => 'Shell']);
        $this->add(['note' => 'shell', 'category_id' => $fuel->id]);
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page->where('remembered', ['shell' => $fuel->id]));
    }

    public function test_money_pages_open_and_odd_months_do_not()
    {
        $this->add();
        $this->get(route('money.setup'))->assertOk()->assertInertia(fn (Assert $page) => $page->component('money-setup')->has('accounts', 2)->has('categories', 18));
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page->has('spent', 1)->where('budget.spent', 25000)->where('money.lastAccount', $this->cash->id));
        $this->get('/money/2027-13')->assertNotFound();
        $this->get('/money/nonsense')->assertNotFound();
    }
}
