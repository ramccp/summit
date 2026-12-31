import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import HealthHeader from '@/components/health-header';
import Trend from '@/components/trend';
import { addDays, formatDay } from '@/lib/dates';
import { count, kilos, litres } from '@/lib/health';
import { gym } from '@/routes';
import { progress } from '@/routes/health';
import type { HealthRecord, HealthTargets } from '@/types';

type Props = {
    today: string;
    days: number;
    targets: HealthTargets;
    planKcal: number | null;
    records: (HealthRecord & { day: string })[];
    food: Record<string, { kcal: number; protein: number }>;
    trained: string[];
    lifts: {
        name: string;
        days: { day: string; weight: number; reps: number }[];
    }[];
};

const RANGES = [
    [30, '30 days'],
    [90, '90 days'],
    [365, 'A year'],
] as const;

/** Each day at the gym lights a lamp. Columns are weeks, Monday at the top. */
function GymDays({
    from,
    today,
    trained,
}: {
    from: string;
    today: string;
    trained: string[];
}) {
    const lit = new Set(trained);
    const first = addDays(
        from,
        -((new Date(`${from}T00:00:00Z`).getUTCDay() + 6) % 7),
    );
    const cells: string[] = [];

    for (let day = first; day <= today; day = addDays(day, 1)) {
        cells.push(day);
    }

    const weeks = Math.ceil(cells.length / 7);

    return (
        <section className="min-w-0 rounded-3xl p-5 glass md:px-6">
            <h2 className="font-display text-lg">Days at the gym</h2>
            <p>
                <span className="font-medium">{trained.length}</span>{' '}
                <span className="text-muted-foreground">
                    {trained.length === 1 ? 'day' : 'days'}
                    {trained.length > 0 &&
                        `, last on ${formatDay(trained[trained.length - 1], { weekday: 'long', day: 'numeric', month: 'long' })}`}
                </span>
            </p>
            <svg
                viewBox={`0 0 ${weeks * 10} 70`}
                className="mt-3 w-full"
                style={{ maxWidth: weeks * 24 }}
                role="img"
                aria-label={`${trained.length} days at the gym`}
            >
                {cells.map((day, i) =>
                    day < from ? null : (
                        <circle
                            key={day}
                            cx={Math.floor(i / 7) * 10 + 5}
                            cy={(i % 7) * 10 + 5}
                            r={lit.has(day) ? 4 : 1.8}
                            fill={
                                lit.has(day) ? 'var(--primary)' : 'var(--track)'
                            }
                        >
                            <title>
                                {formatDay(day)}
                                {lit.has(day) ? ': trained' : ''}
                            </title>
                        </circle>
                    ),
                )}
            </svg>
        </section>
    );
}

export default function Progress(props: Props) {
    const { today, days, targets, records, food, trained, lifts } = props;
    const from = addDays(today, 1 - days);
    const [name, setName] = useState('');
    const lift = lifts.find((one) => one.name === name) ?? lifts[0];
    // A lift without weight, such as push ups, grows in reps.
    const bare = lift?.days.every((day) => day.weight === 0);
    const range = { from, days };

    return (
        <>
            <Head title="Health progress" />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <HealthHeader view="progress" today={today} />
                <nav aria-label="Time shown" className="mb-4 flex gap-2">
                    {RANGES.map(([value, label]) => (
                        <Link
                            key={value}
                            href={progress.url({ query: { days: value } })}
                            preserveScroll
                            aria-current={days === value ? 'true' : undefined}
                            className="grid min-h-11 place-items-center rounded-full px-4 focus-ring glass aria-[current]:bg-none aria-[current]:font-semibold aria-[current]:text-primary aria-[current]:underline aria-[current]:underline-offset-4"
                        >
                            {label}
                        </Link>
                    ))}
                </nav>
                <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                    <Trend
                        title="Body weight"
                        kind="line"
                        {...range}
                        points={records.flatMap((one) =>
                            one.weight === null
                                ? []
                                : [{ day: one.day, value: one.weight }],
                        )}
                        say={kilos}
                        target={targets.weight}
                        empty="Add your weight on the Food page to see it change."
                    />
                    <Trend
                        title={
                            lift
                                ? `${lift.name}, ${bare ? 'most reps' : 'heaviest set'}`
                                : 'Strength'
                        }
                        kind="line"
                        {...range}
                        points={(lift?.days ?? []).map((day) => ({
                            day: day.day,
                            // Reps use the same thousandths as kilograms.
                            value: bare ? day.reps * 1000 : day.weight,
                        }))}
                        say={
                            bare
                                ? (value) => `${Math.round(value / 1000)} reps`
                                : kilos
                        }
                        empty="Save sets on the Gym page to see each lift grow."
                    >
                        {lifts.length > 1 && (
                            <select
                                aria-label="Exercise shown"
                                value={lift.name}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                                className="my-2 min-h-11 w-full rounded-xl border border-input bg-card px-3 focus-ring"
                            >
                                {lifts.map((one) => (
                                    <option key={one.name}>{one.name}</option>
                                ))}
                            </select>
                        )}
                    </Trend>
                    <Trend
                        title="Calories eaten"
                        kind="bars"
                        {...range}
                        points={Object.entries(food).map(([day, one]) => ({
                            day,
                            value: one.kcal,
                        }))}
                        say={(value) => `${count(Math.round(value))} kcal`}
                        target={targets.kcal ?? props.planKcal}
                        empty="Add what you eat to see your calories."
                    />
                    <Trend
                        title="Water"
                        kind="bars"
                        {...range}
                        points={records
                            .filter((one) => one.water > 0)
                            .map((one) => ({ day: one.day, value: one.water }))}
                        say={litres}
                        target={targets.water}
                        empty="Add the water you drink to see it here."
                    />
                    <Trend
                        title="Steps"
                        kind="bars"
                        {...range}
                        points={records.flatMap((one) =>
                            one.steps === null
                                ? []
                                : [{ day: one.day, value: one.steps }],
                        )}
                        say={(value) => count(Math.round(value))}
                        target={targets.steps}
                        empty="Add your steps to see them here."
                    />
                    <GymDays from={from} today={today} trained={trained} />
                </div>
                <p className="mt-4 text-sm">
                    <Link
                        href={gym.url()}
                        className="rounded underline underline-offset-4 focus-ring"
                    >
                        Go to today’s workout
                    </Link>
                </p>
            </div>
        </>
    );
}
