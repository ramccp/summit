<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Invite;
use App\Models\Setting;
use App\Models\User;
use DateTimeZone;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Joining needs an unused invite, unless open sign-up is switched on.
     *
     * @param  array<string, mixed>  $input
     */
    public function create(array $input): User
    {
        $key = 'register|'.request()->ip();

        if (RateLimiter::tooManyAttempts($key, 20)) {
            throw ValidationException::withMessages(['email' => 'Too many tries. Wait an hour and try again.']);
        }

        RateLimiter::hit($key, 3600);

        Validator::make($input, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
            'timezone' => ['nullable', 'string', 'max:64'],
        ])->validate();

        return DB::transaction(function () use ($input): User {
            $token = $input['invite'] ?? null;
            $invite = Invite::findOpen($token);

            if ($invite && ! $invite->claim()) {
                $invite = null;
            }

            if (! $invite?->allowsSignup() && ! Setting::enabled('open_signup')) {
                throw ValidationException::withMessages([
                    'invite' => 'This invite has been used or has expired. Ask for a new link.',
                ]);
            }

            $user = new User([
                'name' => $input['name'],
                'email' => $input['email'],
                'password' => $input['password'],
                'timezone' => $this->timezone($input['timezone'] ?? null),
            ]);
            $user->is_admin = (bool) $invite?->makes_admin;
            // Someone invited in person does not also need to confirm by email.
            $user->email_verified_at = $invite?->allowsSignup() ? now() : null;
            $user->save();

            $invite?->group?->admit($user);
            $invite?->update(['used_by' => $user->id]);

            return $user;
        });
    }

    /**
     * Browsers still call India "Asia/Calcutta", a name many Linux servers do
     * not know. An odd zone must never stop someone from joining.
     */
    private function timezone(?string $zone): string
    {
        return in_array($zone, DateTimeZone::listIdentifiers(), true) ? $zone : 'Asia/Kolkata';
    }
}
