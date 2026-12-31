<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Category;
use App\Models\Entry;
use App\Models\Group;
use App\Models\Repeating;
use App\Models\User;
use App\Support\Dues;
use App\Support\Loan;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RepeatingTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Account $bank;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(CarbonImmutable::parse('2027-01-10 09:00', 'Asia/Kolkata'));
        $this->actingAs($this->user = User::factory()->create());
        $this->bank = Account::firstWhere('kind', 'bank');
    }

    private function add(string $type, array $with = []): TestResponse
    {
        $category = ['rent' => 'Rent', 'emi' => 'Loan EMI', 'bill' => 'Bills', 'income' => 'Salary'][$type];

        return $this->post(route('repeating.store'), [
            'type' => $type, 'name' => 'Thing', 'amount' => '1000', 'every' => 'month', 'starts_on' => '2027-01-05',
            'category_id' => Category::firstWhere('name', $category)->id, 'account_id' => $this->bank->id, ...$with,
        ]);
    }

    private function pay(Repeating $one, ?string $due, string $amount, array $with = []): TestResponse
    {
        return $this->post(route('repeating.pay', $one->id), ['due_on' => $due, 'amount' => $amount, 'happened_on' => '2027-01-10', 'account_id' => $this->bank->id, ...$with]);
    }

    /** @return array<string, string> */
    private function states(string $to = '2027-03-31'): array
    {
        return collect((new Dues($this->user))->between(CarbonImmutable::parse('2026-12-01'), CarbonImmutable::parse($to)))->pluck('state', 'due_on')->all();
    }

    public function test_rent_goes_from_late_to_part_paid_to_paid_and_is_one_entry_each_time()
    {
        $this->add('rent', ['person' => 'Tenant', 'deposit' => '50000'])->assertSessionHasNoErrors();
        $rent = Repeating::sole();
        $this->assertSame(['2027-01-05' => 'late', '2027-02-05' => 'due', '2027-03-05' => 'due'], $this->states());

        $this->pay($rent, '2027-01-05', '400')->assertSessionHasNoErrors();
        $this->assertSame('part', $this->states()['2027-01-05']);
        $this->pay($rent, '2027-01-05', '600')->assertSessionHasNoErrors();
        $this->assertSame('paid', $this->states()['2027-01-05']);
        $this->pay($rent, '2027-01-05', '600')->assertSessionHasErrors('amount');
        $this->pay($rent, '2027-01-06', '600')->assertNotFound();

        $this->assertSame(2, Entry::where('kind', 'income')->count());
        $this->assertSame(100000, Account::withBalances(Account::whereKey($this->bank->id)->get())->first()->balance);
        $this->get(route('bills'))->assertInertia(fn (Assert $page) => $page->component('bills')->has('dues', 1)->where('repeating.0.thisYear', 100000));

        // Deleting the entry makes it due again.
        $this->delete(route('entries.destroy', Entry::latest('id')->first()->id));
        $this->assertSame('part', $this->states()['2027-01-05']);
    }

    public function test_a_rise_leaves_paid_months_alone()
    {
        $this->add('rent');
        $rent = Repeating::sole();
        $this->pay($rent, '2027-01-05', '1000');
        $form = ['name' => 'Flat', 'amount' => '1200', 'every' => 'month', 'starts_on' => '2027-01-05', 'category_id' => $rent->category_id];
        $this->put(route('repeating.update', $rent->id), $form)->assertSessionHasNoErrors();

        $rent->refresh();
        $this->assertSame([100000, 120000], [$rent->amountOn('2027-01-05'), $rent->amountOn('2027-02-05')]);
        $this->assertSame('paid', $this->states()['2027-01-05']);
        $this->put(route('repeating.update', $rent->id), [...$form, 'starts_on' => '2027-01-08'])->assertSessionHasErrors('starts_on');
    }

    public function test_due_dates_on_the_31st_and_other_rhythms()
    {
        $this->add('bill', ['starts_on' => '2027-01-31']);
        $this->assertSame(['2027-01-31', '2027-02-28', '2027-03-31'], array_keys($this->states()));
        Repeating::sole()->update(['every' => 'quarter', 'ends_on' => '2027-06-30']);
        $this->assertSame(['2027-01-31', '2027-04-30'], array_keys($this->states('2027-12-31')));
        Repeating::sole()->update(['every' => 'week', 'ends_on' => '2027-02-10']);
        $this->assertSame(['2027-01-31', '2027-02-07'], array_keys($this->states()));
    }

    public function test_a_loan_follows_what_was_really_paid_and_ends_by_itself()
    {
        // 1,00,000 at 12% a year is 1% a month.
        $this->add('emi', ['principal' => '100000', 'rate' => '12', 'amount' => '900'])->assertSessionHasErrors('amount');
        $this->add('emi', ['principal' => '100000', 'rate' => '12', 'amount' => '34002.21'])->assertSessionHasNoErrors();
        $loan = Repeating::sole();
        $this->assertSame(['months' => 3, 'interest' => 200664, 'last' => 3400222], Loan::finish(10000000, 1200, 3400221));
        $this->assertCount(3, $this->states('2027-12-31'));

        $this->pay($loan, '2027-01-05', '34002.21')->assertSessionHasNoErrors();
        $now = new Loan($loan->fresh());
        $this->assertSame([10000000 + 100000 - 3400221, 100000, 2], [$now->balance, $now->interestPaid, $now->monthsLeft]);

        $this->pay($loan, null, '99999999')->assertSessionHasErrors('amount');
        $this->pay($loan, null, '40000')->assertSessionHasNoErrors();
        $this->assertSame(1, (new Loan($loan->fresh()))->monthsLeft);
        $this->assertCount(2, $this->states('2027-12-31'));
        // An EMI is spending, and never the family's.
        $this->assertSame(2, Entry::where('kind', 'expense')->whereNull('group_id')->count());
    }

    public function test_only_bills_can_be_shared_with_the_group()
    {
        $group = Group::create(['name' => 'Family', 'owner_id' => $this->user->id]);
        $group->admit($this->user);
        $this->add('bill', ['shared' => true])->assertSessionHasNoErrors();
        $this->add('rent', ['shared' => true])->assertSessionHasNoErrors();
        [$bill, $rent] = Repeating::orderBy('id')->get()->all();
        $this->assertSame([true, false], [$bill->shared, $rent->shared]);

        $this->pay($bill, '2027-01-05', '1000', ['shared' => true]);
        $this->pay($rent, '2027-01-05', '1000', ['shared' => true]);
        $this->assertSame([$group->id, null], Entry::orderBy('id')->pluck('group_id')->all());
    }

    public function test_skip_and_stop()
    {
        $this->add('rent');
        $rent = Repeating::sole();
        $this->put(route('repeating.skip', $rent->id), ['due_on' => '2027-01-05']);
        $this->assertSame('skipped', $this->states()['2027-01-05']);
        $this->put(route('repeating.skip', $rent->id), ['due_on' => '2027-01-05']);
        $this->assertSame('late', $this->states()['2027-01-05']);
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page->has('dues', 1)->where('dues.0.state', 'late'));

        $this->pay($rent, '2027-01-05', '1000');
        $this->delete(route('repeating.destroy', $rent->id));
        $this->assertSame(['2027-01-05' => 'paid'], $this->states());
        $this->add('bill');
        $this->delete(route('repeating.destroy', Repeating::latest('id')->first()->id));
        $this->assertDatabaseCount('repeatings', 1);
    }

    public function test_a_member_never_sees_or_uses_another_members_repeating_money()
    {
        $this->add('rent');
        $theirs = Repeating::sole();
        $theirAccount = $this->bank;
        $this->actingAs($me = User::factory()->create());

        $this->get(route('bills'))->assertInertia(fn (Assert $page) => $page->has('dues', 0)->has('late', 0)->has('repeating', 0));
        $this->pay($theirs, '2027-01-05', '1')->assertNotFound();
        $this->put(route('repeating.skip', $theirs->id), ['due_on' => '2027-01-05'])->assertNotFound();
        $this->put(route('repeating.update', $theirs->id), [])->assertNotFound();
        $this->delete(route('repeating.destroy', $theirs->id))->assertNotFound();

        $this->add('bill', ['account_id' => $theirAccount->id])->assertSessionHasErrors('account_id');
        $this->add('bill', ['account_id' => null, 'category_id' => $theirs->category_id])->assertSessionHasErrors('category_id');
    }

    public function test_paying_a_card_bill_is_never_spending_again()
    {
        $card = Account::create(['name' => 'Card', 'kind' => 'card']);
        $this->post(route('repeating.store'), ['type' => 'card', 'name' => 'Card', 'every' => 'month', 'starts_on' => '2027-01-15'])->assertSessionHasErrors('account_id');
        $new = ['type' => 'card', 'name' => 'Card', 'every' => 'month', 'starts_on' => '2027-01-15', 'account_id' => $card->id];
        $this->post(route('repeating.store'), [...$new, 'account_id' => $this->bank->id])->assertSessionHasErrors('account_id');
        $this->post(route('repeating.store'), $new)->assertSessionHasNoErrors();
        $this->post(route('entries.store'), ['kind' => 'expense', 'amount' => '700', 'happened_on' => '2027-01-08', 'account_id' => $card->id, 'category_id' => Category::firstWhere('name', 'Fuel')->id])->assertSessionHasNoErrors();

        $bill = Repeating::sole();
        $this->get(route('bills', '2027-01'))->assertInertia(fn (Assert $page) => $page->where('dues.0.amount', 70000)->where('dues.0.state', 'due'));
        $this->pay($bill, '2027-01-15', '700', ['account_id' => $card->id])->assertSessionHasErrors('account_id');
        $this->pay($bill, '2027-01-15', '700')->assertSessionHasNoErrors();
        $this->pay($bill, '2027-01-15', '700')->assertSessionHasErrors('amount');

        $this->assertSame(70000, (int) Entry::where('kind', 'expense')->sum('amount'));
        $this->assertSame([-70000, 0], [$this->balance($this->bank), $this->balance($card)]);
        $this->assertSame($card->id, $bill->fresh()->account_id);
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page->where('totals.spent', 70000));

        // Moving money to the card the ordinary way settles the bill as well.
        $this->travelTo(CarbonImmutable::parse('2027-02-12 09:00', 'Asia/Kolkata'));
        $this->post(route('entries.store'), ['kind' => 'transfer', 'amount' => '50', 'happened_on' => '2027-02-11', 'account_id' => $this->bank->id, 'to_account_id' => $card->id])->assertSessionHasNoErrors();
        $this->assertSame(['2027-01-15' => 'paid', '2027-02-15' => 'paid', '2027-03-15' => 'due'], $this->states());
    }

    private function balance(Account $account): int
    {
        return (int) Account::withBalances(Account::whereKey($account->id)->get())->first()->getAttribute('balance');
    }
}
