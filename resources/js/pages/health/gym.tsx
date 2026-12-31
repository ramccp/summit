import { Head, Link, router, useForm } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useState } from 'react';
import HealthHeader from '@/components/health-header';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dueLabel } from '@/lib/dates';
import { count, kilos } from '@/lib/health';
import { destroy, store } from '@/routes/gym';
import { index as plans } from '@/routes/plans';
import type { GymSet, PlanDay, PlanItem } from '@/types';

type Before = { name: string; day: string; sets: GymSet[]; best: number };
type Props = {
    date: string;
    today: string;
    plan: PlanDay | null;
    sets: GymSet[];
    before: Record<string, Before>;
};

const stay = { preserveScroll: true, preserveState: true } as const;
const said = (set: GymSet) =>
    set.weight ? `${kilos(set.weight)} × ${set.reps}` : `${set.reps} reps`;

function Exercise({
    name,
    item,
    sets,
    before,
    date,
    today,
}: {
    name: string;
    item?: PlanItem;
    sets: GymSet[];
    before?: Before;
    date: string;
    today: string;
}) {
    // Start from the set just done, or the same set last time, or the plan.
    const guess =
        sets[sets.length - 1] ?? before?.sets[sets.length] ?? before?.sets[0];
    const weight = guess?.weight ?? item?.weight ?? 0;
    const form = useForm({
        exercise: name,
        weight: weight ? String(weight / 1000) : '',
        reps: String(guess?.reps ?? (/^\d+/.exec(item?.reps ?? '')?.[0] || '')),
    });
    const best = Math.max(0, ...sets.map((set) => set.weight));
    const wanted = item?.sets ?? 0;

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 font-display text-xl break-words">
                    {name}
                </h2>
                {before && best > before.best && (
                    <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground">
                        New best
                    </span>
                )}
            </div>
            <p className="text-muted-foreground">
                {item &&
                    [
                        item.sets && `${item.sets} sets`,
                        item.reps &&
                            (/[a-z]/i.test(item.reps)
                                ? item.reps
                                : `${item.reps} reps`),
                        item.weight && kilos(item.weight),
                    ]
                        .filter(Boolean)
                        .join(', ')}
            </p>
            {before && (
                <p className="text-sm text-muted-foreground">
                    {dueLabel(before.day, today)}:{' '}
                    {before.sets.map(said).join(', ')}
                </p>
            )}

            <ol className="mt-3 flex flex-wrap gap-2">
                {sets.map((set, i) => (
                    <li
                        key={set.id}
                        className="flex min-h-11 items-center gap-1 rounded-xl bg-accent pl-3 text-sm font-medium tabular-nums"
                    >
                        {said(set)}
                        <button
                            type="button"
                            aria-label={`Remove set ${i + 1} of ${name}`}
                            onClick={() =>
                                router.delete(destroy.url(set.id), stay)
                            }
                            className="grid size-10 place-items-center rounded-full text-muted-foreground focus-ring hover:text-foreground"
                        >
                            <X className="size-4" />
                        </button>
                    </li>
                ))}
                {Array.from(
                    { length: Math.max(0, wanted - sets.length) },
                    (_, i) => (
                        <li
                            key={`left-${i}`}
                            aria-hidden
                            className="grid min-h-11 w-20 place-items-center rounded-xl border border-dashed border-input text-sm text-muted-foreground"
                        >
                            Set {sets.length + i + 1}
                        </li>
                    ),
                )}
            </ol>

            <form
                className="mt-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(store.url(date), stay);
                }}
            >
                <div className="flex items-center gap-2">
                    <Input
                        inputMode="decimal"
                        autoComplete="off"
                        aria-label={`Weight in kilograms for ${name}`}
                        placeholder="0"
                        value={form.data.weight}
                        onChange={(e) => form.setData('weight', e.target.value)}
                    />
                    <span className="text-sm text-muted-foreground">kg</span>
                    <Input
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={`Reps of ${name}`}
                        placeholder="10"
                        value={form.data.reps}
                        onChange={(e) => form.setData('reps', e.target.value)}
                    />
                    <span className="text-sm text-muted-foreground">
                        {/sec|min|\ds$/i.test(item?.reps ?? '')
                            ? 'time'
                            : 'reps'}
                    </span>
                    <Button
                        className="shrink-0"
                        disabled={form.processing || !form.data.reps}
                    >
                        Save set
                    </Button>
                </div>
                <InputError
                    message={
                        form.errors.weight ??
                        form.errors.reps ??
                        form.errors.exercise
                    }
                />
            </form>
        </section>
    );
}

export default function Gym({ date, today, plan, sets, before }: Props) {
    const [added, setAdded] = useState<{ date: string; name: string }[]>([]);
    const [name, setName] = useState('');
    const shown: { name: string; item?: PlanItem }[] = [];
    const show = (exercise: string, item?: PlanItem) => {
        if (
            !shown.some(
                (one) => one.name.toLowerCase() === exercise.toLowerCase(),
            )
        ) {
            shown.push({ name: exercise, item });
        }
    };
    plan?.items.forEach((item) => show(item.name, item));
    sets.forEach((set) => show(set.exercise));
    added.filter((one) => one.date === date).forEach((one) => show(one.name));
    const moved = sets.reduce((sum, set) => sum + set.weight * set.reps, 0);

    return (
        <>
            <Head title="Gym" />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <HealthHeader view="gym" date={date} today={today} />

                <section className="mb-4 rounded-3xl p-5 glass md:p-6">
                    <p className="font-display text-3xl">
                        {sets.length
                            ? `${sets.length} ${sets.length === 1 ? 'set' : 'sets'} done`
                            : plan?.items.length
                              ? `${plan.items.length} ${plan.items.length === 1 ? 'exercise' : 'exercises'} planned`
                              : plan
                                ? 'Rest day'
                                : 'No workout plan yet'}
                    </p>
                    <p className="text-muted-foreground">
                        {moved > 0 &&
                            `${count(Math.round(moved / 1000))} kg lifted in all. `}
                        {plan
                            ? `${plan.title}, day ${plan.dayNumber} of ${plan.days}.`
                            : 'Add an exercise below, or upload a plan to see each day’s workout here.'}
                    </p>
                    <form
                        className="mt-4 flex max-w-xl gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();

                            if (name.trim()) {
                                setAdded([
                                    ...added,
                                    { date, name: name.trim() },
                                ]);
                                setName('');
                            }
                        }}
                    >
                        <Input
                            list="exercises"
                            maxLength={120}
                            value={name}
                            aria-label="Exercise to add"
                            placeholder="Add an exercise, like Squat"
                            onChange={(event) => setName(event.target.value)}
                        />
                        <datalist id="exercises">
                            {Object.values(before).map((one) => (
                                <option key={one.name} value={one.name} />
                            ))}
                        </datalist>
                        <Button variant="secondary" disabled={!name.trim()}>
                            Add
                        </Button>
                        {!plan && (
                            <Button asChild>
                                <Link href={plans.url()}>Upload plan</Link>
                            </Button>
                        )}
                    </form>
                </section>

                <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                    {shown.map((one) => (
                        <Exercise
                            key={`${date}${one.name.toLowerCase()}`}
                            {...one}
                            sets={sets.filter(
                                (set) =>
                                    set.exercise.toLowerCase() ===
                                    one.name.toLowerCase(),
                            )}
                            before={before[one.name.toLowerCase()]}
                            date={date}
                            today={today}
                        />
                    ))}
                </div>
            </div>
        </>
    );
}
