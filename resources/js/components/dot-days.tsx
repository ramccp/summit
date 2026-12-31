import { useState } from 'react';
import { addDays, formatDay } from '@/lib/dates';
import { rupees } from '@/lib/money';
import type { EntryKind } from '@/types';

const HIGH = 8;

/** The smallest round amount that lets the biggest day fit in eight dots. */
function dotWorth(most: number): number {
    for (let ten = 1000; ; ten *= 10) {
        for (const step of [1, 2, 5]) {
            if (step * ten * HIGH >= most) {
                return step * ten;
            }
        }
    }
}

/** Spending day by day, on the same lamp board as the year. */
export default function DotDays({
    month,
    today,
    entries,
    picked,
    onPick,
}: {
    month: string;
    today: string;
    entries: { amount: number; happened_on: string; kind?: EntryKind }[];
    picked: string | null;
    onPick: (day: string | null) => void;
}) {
    const [over, setOver] = useState<string | null>(null);
    const totals = new Map<string, number>();
    entries
        .filter((entry) => !entry.kind || entry.kind === 'expense')
        .forEach((entry) =>
            totals.set(
                entry.happened_on,
                (totals.get(entry.happened_on) ?? 0) + entry.amount,
            ),
        );
    const days: string[] = [];

    for (
        let day = `${month}-01`;
        day.startsWith(month);
        day = addDays(day, 1)
    ) {
        days.push(day);
    }

    const worth = dotWorth(Math.max(0, ...totals.values()));
    const read = over ?? picked;

    return (
        <div>
            <p className="mb-2 min-h-6 text-sm text-muted-foreground">
                {read ? (
                    <>
                        {formatDay(read)}:{' '}
                        <span className="font-medium text-foreground">
                            {rupees(totals.get(read) ?? 0)} spent
                        </span>
                    </>
                ) : totals.size ? (
                    `Each dot is about ${rupees(worth)}. Tap a day to see only that day.`
                ) : (
                    'Each day you spend lights up here.'
                )}
            </p>
            <div
                className="flex"
                role="group"
                aria-label="Spending by day"
                onPointerLeave={() => setOver(null)}
            >
                {days.map((day) => {
                    const total = totals.get(day) ?? 0;
                    const lit = total
                        ? Math.max(1, Math.round(total / worth))
                        : 0;
                    const number = Number(day.slice(8));

                    return (
                        <button
                            key={day}
                            type="button"
                            aria-pressed={picked === day}
                            aria-label={`${formatDay(day)}: ${rupees(total)} spent`}
                            onPointerEnter={() => setOver(day)}
                            onFocus={() => setOver(day)}
                            onBlur={() => setOver(null)}
                            onClick={() => onPick(picked === day ? null : day)}
                            className="group flex min-w-0 flex-1 flex-col items-center rounded-lg pt-1 focus-ring aria-pressed:bg-accent"
                        >
                            <svg
                                viewBox={`0 0 10 ${HIGH * 10}`}
                                className="w-full max-w-4 text-primary"
                                aria-hidden
                            >
                                {Array.from({ length: HIGH }, (_, i) => (
                                    <circle
                                        key={i}
                                        cx="5"
                                        cy={HIGH * 10 - 5 - i * 10}
                                        r={i < lit ? 4 : 1.6}
                                        fill={
                                            i < lit
                                                ? 'currentColor'
                                                : 'var(--track)'
                                        }
                                    />
                                ))}
                            </svg>
                            <span
                                className={`h-5 text-[0.7rem] leading-5 ${day === today ? 'font-bold text-foreground' : 'text-muted-foreground'}`}
                            >
                                {(number === 1 ||
                                    number % 5 === 0 ||
                                    day === today) &&
                                // Leave room around today's own number.
                                (day === today ||
                                    !today.startsWith(month) ||
                                    Math.abs(number - Number(today.slice(8))) >
                                        1)
                                    ? number
                                    : ''}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
