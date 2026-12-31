<?php

namespace Tests\Feature;

use App\Models\HealthDay;
use App\Models\HealthPlan;
use App\Models\Meal;
use App\Models\PlanItem;
use App\Models\User;
use App\Models\WorkoutSet;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HealthTest extends TestCase
{
    use RefreshDatabase;

    private function plan(string $day, array $items, string $kind = 'diet', array $more = []): array
    {
        return ['kind' => $kind, 'title' => 'Plan', 'starts_on' => $day, 'ends_on' => $day, 'items' => json_encode($items), ...$more];
    }

    public function test_water_steps_and_weight_are_kept_apart_on_one_day()
    {
        $this->actingAs($me = User::factory()->create());
        $day = $me->today()->toDateString();

        $this->put(route('health.update', $day), ['water' => 750])->assertSessionHasNoErrors();
        $this->put(route('health.update', $day), ['steps' => '6500'])->assertSessionHasNoErrors();
        $this->put(route('health.update', $day), ['weight' => '68.55'])->assertSessionHasNoErrors();
        $this->put(route('health.update', $day), ['weight' => 'heavy'])->assertSessionHasErrors('weight');

        $this->assertDatabaseCount('health_days', 1);
        $this->get(route('health'))->assertInertia(fn (Assert $page) => $page->component('health/day')
            ->where('day', ['water' => 750, 'steps' => 6500, 'weight' => 68550])->where('targets.water', 2500));
        $this->get(route('today'))->assertInertia(fn (Assert $page) => $page->where('health.water', 750)->where('health.steps', 6500));

        // The future has not happened yet.
        $this->put(route('health.update', $me->today()->addDay()->toDateString()), ['water' => 1])->assertNotFound();
        $this->get(route('gym', 'not-a-day'))->assertNotFound();
    }

    public function test_a_planned_food_counts_once_and_survives_a_plan_change()
    {
        $this->actingAs($me = User::factory()->create());
        $day = $me->today()->toDateString();
        $line = ['weekday' => null, 'name' => 'Idli', 'slot' => 'breakfast', 'qty' => 2, 'unit' => 'piece', 'kcal' => 116, 'protein' => 38];
        $elsewhere = [...$line, 'weekday' => $me->today()->addDay()->dayOfWeekIso, 'name' => 'Dosa'];

        $this->post(route('plans.store'), $this->plan($day, [$line, $elsewhere]))->assertSessionHasNoErrors();
        $this->get(route('health'))->assertInertia(fn (Assert $page) => $page
            ->has('plan.items', 1)->where('plan.items.0.name', 'Idli')->where('plan.dayNumber', 1)->where('plan.days', 1));

        $item = PlanItem::firstWhere('name', 'Idli');
        $this->post(route('health.planned', [$day, $item->id]));
        $this->post(route('health.planned', [$day, $item->id]));
        $this->assertDatabaseCount('meals', 1);

        $plan = HealthPlan::first();
        $this->put(route('plans.update', $plan->id), $this->plan($day, [[...$line, 'kcal' => 200]]))->assertSessionHasNoErrors();
        $new = PlanItem::sole();
        $this->post(route('health.planned', [$day, $new->id]));
        $this->assertDatabaseCount('meals', 1);
        $this->assertSame(116, Meal::sole()->kcal);

        $this->delete(route('plans.destroy', $plan->id));
        $this->assertDatabaseCount('plan_items', 0);
        $this->assertNull(Meal::sole()->plan_item_id);
    }

    public function test_calories_typed_once_are_offered_again()
    {
        $this->actingAs($me = User::factory()->create());
        $day = $me->today()->toDateString();

        $this->post(route('health.eat', $day), ['slot' => 'lunch', 'items' => [
            ['name' => 'Khichdi', 'qty' => 1, 'unit' => 'bowl', 'kcal' => 300, 'protein' => null],
            ['name' => 'Mystery', 'qty' => 1, 'unit' => 'serving', 'kcal' => null, 'protein' => null],
        ]])->assertSessionHasNoErrors();

        $this->get(route('health'))->assertInertia(fn (Assert $page) => $page->has('meals', 2)->has('known', 1)->where('known.0.kcal', 300));
        $this->post(route('health.eat', $day), ['slot' => 'brunch', 'items' => []])->assertSessionHasErrors(['slot', 'items']);
    }

    public function test_sets_show_the_last_session_and_progress_shows_the_best()
    {
        $this->actingAs($me = User::factory()->create());
        $today = $me->today();
        $old = $today->subDays(3)->toDateString();

        foreach ([['60', 8], ['62.5', 5], ['40', 12]] as [$weight, $reps]) {
            $this->post(route('gym.store', $old), ['exercise' => 'Bench press', 'weight' => $weight, 'reps' => $reps])->assertSessionHasNoErrors();
        }
        $this->post(route('gym.store', $today->toDateString()), ['exercise' => 'bench press', 'weight' => '', 'reps' => 20])->assertSessionHasNoErrors();
        $this->post(route('gym.store', $old), ['exercise' => 'Squat', 'weight' => '10', 'reps' => ''])->assertSessionHasErrors('reps');

        $this->get(route('gym'))->assertInertia(fn (Assert $page) => $page->has('sets', 1)
            ->has('before.bench press.sets', 3)->where('before.bench press.best', 62500)->where('before.bench press.day', $old));
        $this->get(route('health.progress'))->assertInertia(fn (Assert $page) => $page->has('trained', 2)->has('lifts', 1)
            ->where('lifts.0.days.0', ['day' => $old, 'weight' => 62500, 'reps' => 5]));
    }

    public function test_a_workout_plan_file_is_kept_private_and_removed_with_the_plan()
    {
        Storage::fake('local');
        [$me, $other] = User::factory()->count(2)->create();
        $day = $me->today()->toDateString();
        $line = ['weekday' => null, 'name' => 'Squat', 'sets' => 4, 'reps' => '8-12', 'weight' => 50000];

        $this->actingAs($me)->post(route('plans.store'), $this->plan($day, [$line], 'workout', ['file' => UploadedFile::fake()->create('plan.pdf', 20, 'application/pdf')]))
            ->assertSessionHasNoErrors();
        $plan = HealthPlan::sole();
        Storage::disk('local')->assertExists($plan->file);
        $this->get(route('plans.file', $plan->id))->assertOk();
        $this->post(route('plans.store'), $this->plan($day, [$line], 'workout', ['file' => UploadedFile::fake()->create('x.html', 1, 'text/html')]))->assertSessionHasErrors('file');
        $this->post(route('plans.store'), $this->plan($day, []))->assertSessionHasErrors('items');

        $this->actingAs($other)->get(route('plans.file', $plan->id))->assertNotFound();
        $this->actingAs($me)->delete(route('plans.destroy', $plan->id));
        Storage::disk('local')->assertMissing($plan->file);
    }

    public function test_a_member_never_sees_or_touches_another_members_health()
    {
        [$me, $other] = User::factory()->count(2)->create();
        $day = $other->today()->toDateString();
        $this->actingAs($other);
        $this->put(route('health.update', $day), ['water' => 900, 'weight' => 70]);
        $this->post(route('plans.store'), $this->plan($day, [['name' => 'Idli', 'slot' => 'lunch', 'kcal' => 1]]));
        $this->post(route('health.eat', $day), ['slot' => 'lunch', 'items' => [['name' => 'Private', 'qty' => 1, 'unit' => 'cup', 'kcal' => 5]]]);
        $this->post(route('gym.store', $day), ['exercise' => 'Private', 'reps' => 5]);
        [$plan, $item, $meal, $set] = [HealthPlan::sole(), PlanItem::sole(), Meal::sole(), WorkoutSet::sole()];

        $this->actingAs($me);
        $this->get(route('health'))->assertInertia(fn (Assert $page) => $page
            ->where('day.water', 0)->where('lastWeight', null)->has('meals', 0)->where('plan', null)->has('known', 0));
        $this->get(route('gym'))->assertInertia(fn (Assert $page) => $page->has('sets', 0)->where('plan', null));
        $this->get(route('plans.index'))->assertInertia(fn (Assert $page) => $page->has('plans', 0));
        $this->get(route('health.progress'))->assertInertia(fn (Assert $page) => $page->has('records', 0)->has('trained', 0)->has('lifts', 0));

        $this->post(route('health.planned', [$day, $item->id]))->assertNotFound();
        $this->delete(route('health.uneat', $meal->id))->assertNotFound();
        $this->delete(route('gym.destroy', $set->id))->assertNotFound();
        $this->delete(route('plans.destroy', $plan->id))->assertNotFound();
        $this->put(route('plans.update', $plan->id), $this->plan($day, [['name' => 'x', 'slot' => 'lunch']]))->assertNotFound();

        $this->put(route('health.update', $day), ['water' => 100]);
        $this->assertSame(900, HealthDay::withoutGlobalScopes()->firstWhere('user_id', $other->id)->water);
    }
}
