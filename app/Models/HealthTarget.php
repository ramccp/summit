<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** What the member aims for each day, and the weight they want to reach. */
#[Fillable(['water', 'steps', 'kcal', 'protein', 'weight'])]
class HealthTarget extends Model
{
    use BelongsToUser;

    protected $attributes = ['water' => 2500, 'steps' => 8000];

    protected function casts(): array
    {
        return array_fill_keys(['water', 'steps', 'kcal', 'protein', 'weight'], 'integer');
    }

    /** @return array<string, int|null> */
    public static function forPage(): array
    {
        return (self::first() ?? new self)->only(['water', 'steps', 'kcal', 'protein', 'weight'])
            + ['kcal' => null, 'protein' => null, 'weight' => null];
    }
}
