<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** One set of one exercise. Weight is in grams; zero means body weight. */
#[Fillable(['day', 'exercise', 'weight', 'reps'])]
class WorkoutSet extends Model
{
    use BelongsToUser;

    protected function casts(): array
    {
        return ['day' => 'date:Y-m-d', 'weight' => 'integer', 'reps' => 'integer'];
    }
}
