<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Category;
use App\Models\Entry;
use App\Models\Group;
use App\Models\Invite;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GroupTest extends TestCase
{
    use RefreshDatabase;

    private User $me;

    private User $brother;

    private Group $family;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(CarbonImmutable::parse('2027-01-22 09:00', 'Asia/Kolkata'));
        [$this->me, $this->brother] = User::factory()->count(2)->create();
        $this->actingAs($this->me)->post(route('group.store'), ['name' => 'Family'])->assertSessionHasNoErrors();
        $this->family = Group::sole();
        $this->family->admit($this->brother);
        $this->me->refresh();
    }

    private function spend(User $user, string $amount, array $with = [])
    {
        $this->actingAs($user);

        return $this->post(route('entries.store'), [
            'kind' => 'expense', 'amount' => $amount, 'happened_on' => '2027-01-22', 'shared' => true,
            'account_id' => Account::firstWhere('kind', 'bank')->id, 'category_id' => Category::firstWhere('name', 'Groceries')->id, ...$with,
        ]);
    }

    public function test_a_shared_expense_comes_off_the_cap_and_counts_once_as_your_own()
    {
        $this->put(route('group.cap', '2027-01'), ['amount' => '30,000'])->assertSessionHasNoErrors();
        $this->spend($this->me, '500')->assertSessionHasNoErrors();
        $this->spend($this->me, '80', ['shared' => false]);
        $this->spend($this->brother, '1500', ['note' => 'Rice bag']);

        $this->actingAs($this->me);
        $this->get(route('group'))->assertInertia(fn (Assert $page) => $page
            ->where('totals.spent', 200000)->where('totals.left', 2800000)->where('totals.perDay', 280000)
            ->has('entries', 2)->has('people', 2)->where('people.0.spent', 50000)->where('people.1.spent', 150000)
            ->where('entries.0.note', 'Rice bag'));
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page->where('totals.spent', 58000)->has('entries', 2));
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page->where('groupMoney.left', 2800000)->has('spent', 2));
    }

    public function test_the_group_sees_only_shared_spending_and_no_account_or_bill()
    {
        $this->spend($this->brother, '100', ['shared' => false, 'note' => 'Private']);
        $this->spend($this->brother, '200', ['kind' => 'income', 'category_id' => Category::firstWhere('kind', 'income')->id]);
        $this->spend($this->brother, '300', ['note' => 'Shared']);
        $theirs = Entry::firstWhere('note', 'Shared');

        $this->actingAs($this->me);
        $this->get(route('group'))->assertDontSee('Private')->assertInertia(fn (Assert $page) => $page
            ->has('entries', 1)->missing('entries.0.account_id')->missing('entries.0.bill')->where('own', []));
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page->has('entries', 0));

        // Seeing it does not mean changing it.
        $this->delete(route('entries.destroy', $theirs->id))->assertNotFound();
        $this->get(route('entries.bill', $theirs->id))->assertNotFound();
    }

    public function test_someone_outside_the_group_sees_nothing_of_it()
    {
        $this->spend($this->me, '500');
        $outsider = User::factory()->create();
        $outsider->forceFill(['is_admin' => true])->save();
        $this->actingAs($outsider);

        $this->get(route('group'))->assertInertia(fn (Assert $page) => $page->component('group-start'));
        $this->put(route('group.cap', '2027-01'), ['amount' => '1'])->assertNotFound();
        $this->post(route('group.invite'), ['label' => 'x'])->assertNotFound();
        $this->delete(route('group.depart', $this->brother))->assertNotFound();

        // A group cannot be named in the form, and nobody without one can share.
        $this->spend($outsider, '9', ['group_id' => $this->family->id])->assertSessionHasNoErrors();
        $this->assertNull(Entry::latest('id')->first()->group_id);

        // Two groups never mix.
        $this->post(route('group.store'), ['name' => 'Others']);
        $this->actingAs($outsider->refresh())->get(route('group'))->assertInertia(fn (Assert $page) => $page->has('entries', 0)->has('people', 1));
    }

    public function test_a_cap_carries_forward_and_sharing_can_be_switched_later()
    {
        $this->put(route('group.cap', '2027-01'), ['amount' => '30000']);
        $this->put(route('group.cap', '2027-03'), ['amount' => '20000']);
        $this->assertSame([0, 3000000, 3000000, 2000000], array_map($this->family->capFor(...), ['2026-12', '2027-01', '2027-02', '2027-05']));

        $this->spend($this->me, '500');
        $entry = Entry::sole();
        $same = ['kind' => 'expense', 'amount' => '500', 'happened_on' => '2027-01-22', 'account_id' => $entry->account_id, 'category_id' => $entry->category_id];
        $this->patch(route('entries.update', $entry), $same);
        $this->assertSame($this->family->id, $entry->fresh()->group_id);
        $this->patch(route('entries.update', $entry), [...$same, 'shared' => false]);
        $this->assertNull($entry->fresh()->group_id);
    }

    public function test_a_family_link_signs_up_new_people_and_joins_existing_ones()
    {
        $this->me->forceFill(['is_admin' => true])->save();
        $link = fn () => Invite::issue('Mom', $this->me, group: $this->family)[1];
        $token = fn (string $url) => explode('invite=', $url)[1];

        // New person: the link leads to sign-up, and signing up puts them in the group.
        $first = $link();
        $this->post(route('logout'));
        $this->get($first)->assertRedirect(route('register', ['invite' => $token($first)]));
        $this->post(route('register.store'), ['name' => 'Mom', 'email' => 'mom@example.com', 'password' => 'password', 'password_confirmation' => 'password', 'invite' => $token($first)])
            ->assertSessionHasNoErrors();
        $mom = User::firstWhere('email', 'mom@example.com');
        $this->assertSame([$this->family->id, 2], [$mom->group_id, $mom->group_color]);
        $this->get($first)->assertRedirect(route('group'));

        $unused = $link();
        $this->get($unused)->assertRedirect(route('group'));
        $this->assertNotNull(Invite::findOpen($token($unused)));

        // Existing person: asked first, then joined. The link works once.
        $second = $link();
        $friend = User::factory()->create();
        $this->actingAs($friend)->get($second)->assertInertia(fn (Assert $page) => $page->component('group-join')->where('name', 'Family'));
        $this->assertNull($friend->fresh()->group_id);
        $this->post(route('group.join'), ['invite' => $token($second)])->assertRedirect(route('group'));
        $this->assertSame($this->family->id, $friend->fresh()->group_id);
        $this->actingAs(User::factory()->create())->post(route('group.join'), ['invite' => $token($second)])->assertSessionHasErrors('invite');

        // Five at most, and a refused join leaves the link unused.
        $this->family->admit(User::factory()->create());
        $third = $link();
        $this->actingAs(User::factory()->create())->post(route('group.join'), ['invite' => $token($third)])->assertSessionHasErrors('invite');
        $this->assertNotNull(Invite::findOpen($token($third)));
    }

    public function test_a_group_link_from_an_ordinary_member_cannot_open_new_accounts()
    {
        $token = explode('invite=', Invite::issue('Friend', $this->me, group: $this->family)[1])[1];
        $this->post(route('logout'));
        $this->get(route('register', ['invite' => $token]))->assertInertia(fn (Assert $page) => $page->where('canJoin', false));
        $this->post(route('register.store'), ['name' => 'X', 'email' => 'x@example.com', 'password' => 'password', 'password_confirmation' => 'password', 'invite' => $token])
            ->assertSessionHasErrors('invite');
        $this->assertNotNull(Invite::findOpen($token));
        $this->assertDatabaseMissing('users', ['email' => 'x@example.com']);
    }

    public function test_leaving_keeps_the_past_hands_over_and_closes_an_empty_group()
    {
        $this->spend($this->brother, '100');
        $this->actingAs($this->brother)->delete(route('group.depart', $this->me))->assertNotFound();
        $this->actingAs($this->me->refresh())->delete(route('group.depart', $this->brother))->assertRedirect(route('group'));
        $this->get(route('group'))->assertInertia(fn (Assert $page) => $page->where('totals.spent', 10000)->where('people.1.member', false)->where('people.1.color', null));
        $this->actingAs($this->brother->refresh())->get(route('group'))->assertInertia(fn (Assert $page) => $page->component('group-start'));

        // The one who runs it deletes their account: the next member takes over.
        $this->family->admit($this->brother);
        $this->actingAs($this->me->refresh())->delete(route('profile.destroy'), ['password' => 'password']);
        $this->assertSame($this->brother->id, $this->family->refresh()->owner_id);

        $this->actingAs($this->brother->refresh())->delete(route('group.depart', $this->brother));
        $this->assertModelMissing($this->family);
        $this->assertDatabaseHas('entries', ['user_id' => $this->brother->id, 'group_id' => null]);
    }
}
