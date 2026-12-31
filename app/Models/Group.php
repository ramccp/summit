<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * People who share one monthly cap. A group only ever sees the expenses its
 * members chose to share with it; everything else stays private to each person.
 */
#[Fillable(['name', 'owner_id'])]
class Group extends Model
{
    /** One clearly different chart colour each. */
    public const MOST = 5;

    /** @return HasMany<User, $this> */
    public function members(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /** @return HasMany<GroupCap, $this> */
    public function caps(): HasMany
    {
        return $this->hasMany(GroupCap::class);
    }

    public function capFor(string $month): int
    {
        return (int) $this->caps()->where('month', '<=', $month)->orderByDesc('month')->value('amount');
    }

    public function admit(User $user): void
    {
        DB::transaction(function () use ($user): void {
            // Lock the group so two people joining at once cannot take the last place.
            self::whereKey($this->id)->lockForUpdate()->first();
            $taken = $this->members()->pluck('group_color')->all();
            $free = array_diff(range(0, self::MOST - 1), $taken);

            if ($free === []) {
                throw ValidationException::withMessages(['invite' => 'This group is full. It can have '.self::MOST.' people.']);
            }

            $user->forceFill(['group_id' => $this->id, 'group_color' => min($free)])->save();
        });
    }

    /** Past shared expenses stay in the group's totals, so old months do not change. */
    public function depart(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $user->forceFill(['group_id' => null, 'group_color' => null])->save();
            $next = $this->members()->orderBy('id')->value('id');

            if ($next === null) {
                $this->delete();
            } elseif ($this->owner_id === $user->id) {
                $this->update(['owner_id' => $next]);
            }
        });
    }
}
