<?php

namespace App\Support;

/** Money is whole paise everywhere. Rupees exist only in what people type and read. */
final class Money
{
    /** "1,250.50" becomes 125050. Null when it is not an amount. */
    public static function paise(string $typed): ?int
    {
        $plain = str_replace([',', ' ', '₹'], '', $typed);

        if (! preg_match('/^(-?)(\d{1,10})(?:\.(\d{1,2}))?$/D', $plain, $part)) {
            return null;
        }

        $paise = (int) $part[2] * 100 + (int) str_pad($part[3] ?? '', 2, '0');

        return $part[1] === '-' ? -$paise : $paise;
    }

    /** 12345650 becomes "₹1,23,456.50". Written by hand because hosts often lack the intl extension. */
    public static function show(int $paise): string
    {
        $rupees = (string) intdiv(abs($paise), 100);
        $rest = abs($paise) % 100;
        $last = substr($rupees, -3);
        $front = substr($rupees, 0, -3);
        $front = $front === '' ? '' : preg_replace('/\B(?=(\d{2})+$)/', ',', $front).',';

        return ($paise < 0 ? '-' : '').'₹'.$front.$last.($rest ? sprintf('.%02d', $rest) : '');
    }
}
