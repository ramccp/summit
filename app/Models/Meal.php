<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * One thing eaten. It keeps its own calories, so later changes never rewrite the past.
 *
 * @property CarbonImmutable $day
 */
#[Fillable(['day', 'slot', 'name', 'qty', 'unit', 'kcal', 'protein', 'plan_item_id'])]
class Meal extends Model
{
    use BelongsToUser;

    public const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner'];

    protected function casts(): array
    {
        return ['day' => 'date:Y-m-d', 'qty' => 'float', 'kcal' => 'integer', 'protein' => 'integer', 'plan_item_id' => 'integer'];
    }

    /** @return array<string, mixed> */
    public function forPage(): array
    {
        return $this->only(['id', 'slot', 'name', 'qty', 'unit', 'kcal', 'protein', 'plan_item_id']);
    }
}
