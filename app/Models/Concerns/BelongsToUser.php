<?php

namespace App\Models\Concerns;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

/**
 * Everything a member records is private to them. Any model using this trait
 * only ever returns the signed-in member's rows, so another member's record
 * is "not found" everywhere, including in route bindings. With nobody signed
 * in it returns nothing.
 */
trait BelongsToUser
{
    protected static function bootBelongsToUser(): void
    {
        static::addGlobalScope('owner', function (Builder $query): void {
            $query->where($query->qualifyColumn('user_id'), Auth::id() ?? 0);
        });

        static::creating(function (self $model): void {
            if (! $model->getAttribute('user_id')) {
                $model->setAttribute('user_id', Auth::id());
            }
        });
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
