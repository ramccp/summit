<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * A single-use sign-up link. Only a hash of the token is stored, so the link
 * itself is shown once, when it is made.
 */
#[Fillable(['label', 'token_hash', 'makes_admin', 'expires_at', 'used_at', 'used_by', 'created_by', 'group_id'])]
class Invite extends Model
{
    protected function casts(): array
    {
        return ['makes_admin' => 'boolean', 'expires_at' => 'datetime', 'used_at' => 'datetime'];
    }

    /** @return array{0: self, 1: string} the invite and its link */
    public static function issue(string $label, ?User $by = null, bool $admin = false, ?Group $group = null): array
    {
        $token = Str::random(48);

        $invite = self::create([
            'label' => $label,
            'token_hash' => hash('sha256', $token),
            'makes_admin' => $admin,
            'expires_at' => CarbonImmutable::now()->addDays(7),
            'created_by' => $by?->id,
            'group_id' => $group?->id,
        ]);

        return [$invite, route($group ? 'group.joining' : 'register', ['invite' => $token])];
    }

    public static function findOpen(mixed $token): ?self
    {
        return is_string($token) && $token !== ''
            ? self::open()->where('token_hash', hash('sha256', $token))->first()
            : null;
    }

    /** Take it in one statement, so two people cannot use the same link. */
    public function claim(): bool
    {
        return self::open()->whereKey($this->id)->update(['used_at' => now()]) === 1;
    }

    /** Only the app's owner decides who may have an account; a group's link by anyone else is for existing members. */
    public function allowsSignup(): bool
    {
        return $this->group_id === null || (bool) $this->creator?->is_admin;
    }

    /** @return BelongsTo<Group, $this> */
    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class);
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return Builder<self> */
    public static function open(): Builder
    {
        return self::query()->whereNull('used_at')->where('expires_at', '>', now());
    }
}
