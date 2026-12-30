<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Invite;
use App\Models\Setting;
use App\Models\User;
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
            'timezone' => ['nullable', 'timezone:all_with_bc'],
        ])->validate();

        return DB::transaction(function () use ($input): User {
            $token = $input['invite'] ?? null;
            $invite = Invite::findOpen($token);

            // Claim it in one statement, so two people cannot use the same link.
            if ($invite && Invite::open()->whereKey($invite->id)->update(['used_at' => now()]) !== 1) {
                $invite = null;
            }

            if (! $invite && ! Setting::enabled('open_signup')) {
                throw ValidationException::withMessages([
                    'invite' => 'This invite has been used or has expired. Ask for a new link.',
                ]);
            }

            $user = new User([
                'name' => $input['name'],
                'email' => $input['email'],
                'password' => $input['password'],
                'timezone' => $input['timezone'] ?? 'Asia/Kolkata',
            ]);
            $user->is_admin = (bool) $invite?->makes_admin;
            // Someone invited in person does not also need to confirm by email.
            $user->email_verified_at = $invite ? now() : null;
            $user->save();

            $invite?->update(['used_by' => $user->id]);

            return $user;
        });
    }
}
