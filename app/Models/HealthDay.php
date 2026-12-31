<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** One day's water (ml), steps and body weight (grams). */
#[Fillable(['day', 'water', 'steps', 'weight'])]
class HealthDay extends Model
{
    use BelongsToUser;

    protected $attributes = ['water' => 0];

    protected function casts(): array
    {
        return ['day' => 'date:Y-m-d', 'water' => 'integer', 'steps' => 'integer', 'weight' => 'integer'];
    }
}
