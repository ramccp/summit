<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** One food in a diet plan, or one exercise in a workout plan. */
#[Fillable(['weekday', 'name', 'slot', 'qty', 'unit', 'kcal', 'protein', 'sets', 'reps', 'weight'])]
class PlanItem extends Model
{
    use BelongsToUser;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['weekday' => 'integer', 'qty' => 'float', 'kcal' => 'integer', 'protein' => 'integer', 'sets' => 'integer', 'weight' => 'integer'];
    }

    /** @return array<string, mixed> */
    public function forPage(): array
    {
        return $this->only(['id', 'weekday', 'name', 'slot', 'qty', 'unit', 'kcal', 'protein', 'sets', 'reps', 'weight']);
    }
}
