<?php

namespace App\Models;

use App\Models\Concerns\BelongsToUser;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** The one thing that matters most on a day. At most one per member per day. */
#[Fillable(['day', 'title', 'done'])]
class DayPriority extends Model
{
    use BelongsToUser;

    protected $attributes = ['done' => false];

    protected function casts(): array
    {
        return ['day' => 'date:Y-m-d', 'done' => 'boolean'];
    }
}
