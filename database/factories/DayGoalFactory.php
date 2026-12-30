<?php

namespace Database\Factories;

use App\Models\DayGoal;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<DayGoal> */
class DayGoalFactory extends Factory
{
    public function definition(): array
    {
        return ['user_id' => User::factory(), 'title' => fake()->sentence(4), 'day' => now()->toDateString(), 'done' => false];
    }
}
