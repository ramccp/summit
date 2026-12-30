<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Site-wide switches. A switch with no row is off. */
#[Fillable(['name', 'value'])]
class Setting extends Model
{
    public static function enabled(string $name): bool
    {
        return self::query()->where('name', $name)->value('value') === '1';
    }

    public static function switch(string $name, bool $on): void
    {
        self::updateOrCreate(['name' => $name], ['value' => $on ? '1' : '0']);
    }
}
