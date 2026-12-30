<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Database\Factories\DayGoalFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['day', 'title', 'done'])]
class DayGoal extends Model
{
    /** @use HasFactory<DayGoalFactory> */
    use BelongsToUser, HasFactory;

    protected $attributes = ['done' => false];

    protected function casts(): array
    {
        return ['day' => 'date:Y-m-d', 'done' => 'boolean'];
    }
}
