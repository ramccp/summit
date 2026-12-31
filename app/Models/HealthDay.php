<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * One day's water (ml), steps and body weight (grams).
 *
 * @property CarbonImmutable $day
 */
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
