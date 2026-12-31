<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['month', 'amount'])]
class GroupCap extends Model
{
    protected function casts(): array
    {
        return ['amount' => 'integer'];
    }
}
