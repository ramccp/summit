<?php

namespace Tests\Feature;

use App\Models\DayGoal;
use App\Models\DayPriority;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
