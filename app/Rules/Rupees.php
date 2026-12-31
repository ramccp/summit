<?php

namespace App\Rules;

use App\Support\Money;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** An amount as people type it: 250, 1,250 or 99.50. */
class Rupees implements ValidationRule
{
    public function __construct(private bool $allowZero = false, private bool $allowMinus = false) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $paise = is_string($value) || is_int($value) ? Money::paise((string) $value) : null;

        if ($paise === null || ($paise < 0 && ! $this->allowMinus)) {
            $fail('Enter an amount like 250 or 99.50.');
        } elseif ($paise === 0 && ! $this->allowZero) {
            $fail('Enter an amount above zero.');
        }
    }
}
