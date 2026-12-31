<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Category;
use App\Models\DayGoal;
use App\Models\DayPriority;
use App\Models\Entry;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PrivacyTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_member_never_sees_or_touches_another_members_records()
    {
        [$me, $other] = User::factory()->count(2)->create();
        $day = $other->today()->toDateString();
        $task = Task::factory()->for($other)->create(['due_on' => $day, 'title' => 'Private']);
        $goal = DayGoal::factory()->for($other)->create(['day' => $day]);
        $this->actingAs($other)->put(route('priority.update', $day), ['title' => 'Private']);

        $this->actingAs($me);
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page
            ->has('tasks', 0)->has('goals', 0)->where('priority', null)
            ->where('week', fn ($week) => collect($week)->sum('total') === 0));
        $this->get(route('tasks.index'))->assertInertia(fn (Assert $page) => $page->has('open', 0)->has('done', 0));

        $this->patch(route('tasks.update', $task->id), ['title' => 'Mine now'])->assertNotFound();
        $this->delete(route('tasks.destroy', $task->id))->assertNotFound();
        $this->patch(route('goals.update', $goal->id), ['done' => true])->assertNotFound();
        $this->delete(route('goals.destroy', $goal->id))->assertNotFound();

        // Same day, own priority: theirs is left alone.
        $this->put(route('priority.update', $day), ['title' => 'Mine'])->assertRedirect();
        $this->assertDatabaseHas('day_priorities', ['user_id' => $other->id, 'title' => 'Private']);
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'title' => 'Private']);
    }

    public function test_a_member_never_sees_or_uses_another_members_money()
    {
        Storage::fake('local');
        [$me, $other] = User::factory()->count(2)->create();
        $this->actingAs($other);
        $account = Account::firstWhere('kind', 'bank');
        $category = Category::firstWhere('kind', 'expense');
        $entry = Entry::factory()->create([
            'user_id' => $other->id, 'account_id' => $account->id, 'category_id' => $category->id, 'bill' => 'bills/x/private.jpg',
        ]);
        Storage::disk('local')->put('bills/x/private.jpg', 'x');
        $month = $other->today()->format('Y-m');
        $this->put(route('budgets.update', $month), ['limits' => [$category->id => '500']]);

        $this->actingAs($me);
        $this->get(route('money'))->assertInertia(fn (Assert $page) => $page
            ->has('entries', 0)->has('budgets', 0)->where('totals.spent', 0)->where('totals.limit', 0)
            ->where('accounts', fn ($rows) => collect($rows)->pluck('id')->doesntContain($account->id))
            ->where('money.categories', fn ($rows) => collect($rows)->pluck('id')->doesntContain($category->id)));
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page->has('spent', 0));

        $mine = Account::firstWhere('kind', 'cash');
        $myCategory = Category::firstWhere('kind', 'expense');
        $good = ['kind' => 'expense', 'amount' => '5', 'happened_on' => $me->today()->toDateString(), 'account_id' => $mine->id, 'category_id' => $myCategory->id];

        $this->get(route('entries.bill', $entry->id))->assertNotFound();
        $this->patch(route('entries.update', $entry->id), $good)->assertNotFound();
        $this->delete(route('entries.destroy', $entry->id))->assertNotFound();
        $this->patch(route('accounts.update', $account->id), ['name' => 'x', 'kind' => 'bank'])->assertNotFound();
        $this->delete(route('accounts.destroy', $account->id))->assertNotFound();
        $this->put(route('accounts.restore', $account->id))->assertNotFound();
        $this->patch(route('categories.update', $category->id), ['name' => 'x', 'icon' => 'other'])->assertNotFound();
        $this->delete(route('categories.destroy', $category->id))->assertNotFound();
        $this->put(route('categories.restore', $category->id))->assertNotFound();

        // Nor can my own entry point at their account or category.
        $this->post(route('entries.store'), [...$good, 'account_id' => $account->id])->assertSessionHasErrors('account_id');
        $this->post(route('entries.store'), [...$good, 'category_id' => $category->id])->assertSessionHasErrors('category_id');
        $this->post(route('entries.store'), [...$good, 'kind' => 'transfer', 'to_account_id' => $account->id])->assertSessionHasErrors('to_account_id');
        $this->put(route('budgets.update', $month), ['limits' => [$category->id => '1']]);
        $this->assertDatabaseHas('budgets', ['category_id' => $category->id, 'amount' => 50000]);
        $this->assertDatabaseCount('budgets', 1);
        $this->assertDatabaseCount('entries', 1);
    }

    public function test_an_owner_has_no_extra_access_and_user_id_cannot_be_sent()
    {
        $other = User::factory()->create();
        $owner = User::factory()->create();
        $owner->forceFill(['is_admin' => true])->save();
        $task = Task::factory()->for($other)->create();

        $this->actingAs($owner)->patch(route('tasks.update', $task->id), ['done' => true])->assertNotFound();
        $this->post(route('tasks.store'), ['title' => 'Test', 'user_id' => $other->id]);
        $this->assertDatabaseHas('tasks', ['title' => 'Test', 'user_id' => $owner->id]);
    }

    public function test_nobody_signed_in_means_no_rows()
    {
        Task::factory()->create();

        $this->assertSame(0, Task::count());
        $this->assertSame(0, DayPriority::count());
    }

    public function test_deleting_an_account_removes_its_records()
    {
        $user = User::factory()->create();
        Task::factory()->for($user)->create();
        $this->actingAs($user)->delete(route('profile.destroy'), ['password' => 'password']);

        $this->assertDatabaseCount('tasks', 0);
    }
}
