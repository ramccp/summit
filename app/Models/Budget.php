<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** A category's monthly limit, in force from `month` until a later row replaces it. Zero means no limit. */
#[Fillable(['category_id', 'month', 'amount'])]
class Budget extends Model
{
    use BelongsToUser;

    protected function casts(): array
    {
        return ['amount' => 'integer'];
    }

    /** @return array<int, int> category id => limit in paise */
    public static function inForce(string $month): array
    {
        return self::where('month', '<=', $month)->orderBy('month')->pluck('amount', 'category_id')->all();
    }
}
