<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * A single-use sign-up link. Only a hash of the token is stored, so the link
 * itself is shown once, when it is made.
 */
#[Fillable(['label', 'token_hash', 'makes_admin', 'expires_at', 'used_at', 'used_by', 'created_by'])]
class Invite extends Model
{
    protected function casts(): array
    {
        return ['makes_admin' => 'boolean', 'expires_at' => 'datetime', 'used_at' => 'datetime'];
    }

    /** @return array{0: self, 1: string} the invite and its link */
    public static function issue(string $label, ?User $by = null, bool $admin = false): array
    {
        $token = Str::random(48);

        $invite = self::create([
            'label' => $label,
            'token_hash' => hash('sha256', $token),
            'makes_admin' => $admin,
            'expires_at' => CarbonImmutable::now()->addDays(7),
            'created_by' => $by?->id,
        ]);

        return [$invite, route('register', ['invite' => $token])];
    }

    public static function findOpen(mixed $token): ?self
    {
        return is_string($token) && $token !== ''
            ? self::open()->where('token_hash', hash('sha256', $token))->first()
            : null;
    }

    /** @return Builder<self> */
    public static function open(): Builder
    {
        return self::query()->whereNull('used_at')->where('expires_at', '>', now());
    }
}
