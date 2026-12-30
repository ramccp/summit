<?php

namespace Tests\Feature;

use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TodayTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        // 1 am on 1 January in India, still 31 December in UTC.
        $this->travelTo('2026-12-31 19:30:00');
        $this->user = User::factory()->create(['timezone' => 'Asia/Kolkata']);
        $this->actingAs($this->user);
    }

    public function test_today_follows_the_members_own_calendar()
    {
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page->where('date', '2027-01-01'));

        $task = Task::factory()->for($this->user)->create(['due_on' => '2027-01-01']);
        $this->patch(route('tasks.update', $task), ['done' => true]);
        $this->assertSame('2027-01-01', $task->fresh()->done_on->toDateString());
    }

    public function test_unfinished_tasks_carry_forward_to_today_only()
    {
        Task::factory()->for($this->user)->create(['due_on' => '2026-12-28']);
        Task::factory()->for($this->user)->create(['due_on' => null]);

        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page
            ->has('tasks', 1)->where('week.4', ['date' => '2027-01-01', 'done' => 0, 'total' => 1]));
        $this->get(route('today', '2027-01-02'))->assertInertia(fn (Assert $page) => $page->has('tasks', 0));
        $this->get(route('today', '2026-12-28'))->assertInertia(fn (Assert $page) => $page->has('tasks', 1));
    }

    public function test_goals_and_priority_can_be_set_ticked_and_cleared()
    {
        $this->post(route('goals.store'), ['title' => 'Read', 'day' => '2027-01-01'])->assertSessionHasNoErrors();
        $this->put(route('priority.update', '2027-01-01'), ['title' => 'Plan']);
        $this->put(route('priority.update', '2027-01-01'), ['done' => true]);

        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page
            ->has('goals', 1)->where('priority', ['title' => 'Plan', 'done' => true])
            ->where('week.4', ['date' => '2027-01-01', 'done' => 1, 'total' => 2]));

        $this->put(route('priority.update', '2027-01-01'), ['title' => '']);
        $this->assertDatabaseCount('day_priorities', 0);
    }

    public function test_dates_that_do_not_exist_are_not_found()
    {
        $this->get(route('today', '2027-02-30'))->assertNotFound();
        $this->get('/today/nonsense')->assertNotFound();
    }
}
