import { Head, router, useForm } from '@inertiajs/react';
import { Paperclip } from 'lucide-react';
import { useRef, useState } from 'react';
import Choice from '@/components/choice';
import HealthHeader from '@/components/health-header';
import InputError from '@/components/input-error';
import Sheet from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addDays, formatDay } from '@/lib/dates';
import { portion } from '@/lib/foods';
import { count, kilos } from '@/lib/health';
import { readPlan, SLOTS, WEEKDAYS, writePlan } from '@/lib/plan-text';
import type { PlanKind, PlanLine } from '@/lib/plan-text';
import { shrinkPhoto } from '@/lib/shrink-photo';
import { destroy, file as planFile, store, update } from '@/routes/plans';
import type { Plan } from '@/types';

type Props = { today: string; plans: Plan[] };

const NAMES = { diet: 'Diet', workout: 'Workout' } as const;
const EXAMPLE = {
    diet: 'Monday\nBreakfast: 3 idli, 1 cup sambar\nLunch: 2 roti, 1 cup dal, salad\nDinner: 100 g paneer, 1 roti\n\nEvery day\nSnacks: 5 almonds, 1 banana',
    workout:
        'Monday\nBench press 4 x 10 40 kg\nPush up 3 x 15\n\nWednesday\nSquat 4 x 8-12 50 kg\nPlank 3 x 60 sec',
};
const short = (day: string) =>
    formatDay(day, { day: 'numeric', month: 'short', year: 'numeric' });

/** The lines as they were understood, so a wrong reading is seen before saving. */
function Lines({ items, kind }: { items: PlanLine[]; kind: PlanKind }) {
    return [null, 1, 2, 3, 4, 5, 6, 7].map((day) => {
        const own = items.filter((item) => item.weekday === day);
        const kcal = own.reduce((sum, item) => sum + (item.kcal ?? 0), 0);

        return own.length ? (
            <div key={day ?? 'all'} className="py-2">
                <h3 className="flex justify-between gap-3 font-medium">
                    {day ? WEEKDAYS[day - 1] : 'Every day'}
                    {kcal > 0 && (
                        <span className="font-normal text-muted-foreground">
                            {count(kcal)} kcal
                        </span>
                    )}
                </h3>
                {(kind === 'diet'
                    ? SLOTS.map(({ key, label }) => ({
                          label,
                          lines: own.filter((item) => item.slot === key),
                      }))
                    : [{ label: '', lines: own }]
                )
                    .filter((part) => part.lines.length)
                    .map((part) => (
                        <p
                            key={part.label}
                            className="text-sm text-muted-foreground"
                        >
                            {part.label && (
                                <span className="text-foreground">
                                    {part.label}:{' '}
                                </span>
                            )}
                            {part.lines
                                .map((item) =>
                                    kind === 'diet'
                                        ? `${item.name} ${portion(item)}${item.kcal === null ? ' (calories not known)' : ''}`
                                        : [
                                              item.name,
                                              [item.sets, item.reps]
                                                  .filter(Boolean)
                                                  .join(' × '),
                                              item.weight && kilos(item.weight),
                                          ]
                                              .filter(Boolean)
                                              .join(' '),
                                )
                                .join(', ')}
                        </p>
                    ))}
            </div>
        ) : null;
    });
}

function PlanSheet({
    plan,
    today,
    onClose,
}: {
    plan: Plan | null;
    today: string;
    onClose: () => void;
}) {
    const picker = useRef<HTMLInputElement>(null);
    const [text, setText] = useState(
        plan ? writePlan(plan.items, plan.kind) : '',
    );
    const [note, setNote] = useState('');
    const [reading, setReading] = useState(false);
    const form = useForm({
        kind: plan?.kind ?? ('diet' as PlanKind),
        title: plan?.title ?? '',
        starts_on: plan?.starts_on ?? today,
        ends_on: plan?.ends_on ?? addDays(today, 29),
        file: null as File | null,
    });
    const { kind, starts_on } = form.data;
    const weekday = starts_on
        ? new Date(`${starts_on}T00:00:00Z`).getUTCDay() || 7
        : 1;
    const items = readPlan(text, kind, weekday);
    const errors = form.errors as Record<string, string | undefined>;
    const lineError = Object.entries(errors).find(([key]) =>
        key.startsWith('items'),
    )?.[1];

    const pick = async (file: File) => {
        setReading(true);
        setNote('');
        const photo = file.type.startsWith('image/');
        form.setData('file', photo ? await shrinkPhoto(file) : file);

        try {
            // Loaded only when a file is chosen; reading a PDF needs a lot of code.
            const { readFile } = await import('@/lib/read-file');
            const found = photo ? '' : (await readFile(file)).trim();

            if (found) {
                setText(found);
            }

            setNote(
                photo
                    ? 'The photo is kept with the plan. Type what it says below.'
                    : found
                      ? 'Check the plan below and fix anything that was read wrongly.'
                      : 'There is no text in this file, so it may be a scan. Type what it says below.',
            );
        } catch {
            setNote('This file could not be read. Type the plan below.');
        } finally {
            setReading(false);
        }
    };

    return (
        <Sheet title={plan ? 'Change plan' : 'Add a plan'} onClose={onClose}>
            <form
                className="grid min-w-0 gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.transform((data) => ({
                        ...data,
                        items: JSON.stringify(items),
                    }));
                    const options = {
                        preserveScroll: true,
                        onSuccess: onClose,
                    };

                    if (plan) {
                        form.put(update.url(plan.id), options);
                    } else {
                        form.post(store.url(), options);
                    }
                }}
            >
                {!plan && (
                    <>
                        <div className="grid grid-cols-2 gap-2">
                            {(['diet', 'workout'] as const).map((one) => (
                                <Choice
                                    key={one}
                                    picked={kind === one}
                                    onPick={() => form.setData('kind', one)}
                                >
                                    {NAMES[one]}
                                </Choice>
                            ))}
                        </div>
                        <div>
                            <input
                                ref={picker}
                                type="file"
                                hidden
                                accept=".pdf,.xlsx,.csv,.txt,image/*"
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    event.target.value = '';

                                    if (file) {
                                        void pick(file);
                                    }
                                }}
                            />
                            <Button
                                type="button"
                                variant="secondary"
                                className="w-full"
                                disabled={reading}
                                onClick={() => picker.current?.click()}
                            >
                                <Paperclip />
                                <span className="truncate">
                                    {reading
                                        ? 'Reading the file…'
                                        : (form.data.file?.name ??
                                          'Upload PDF, Excel or photo')}
                                </span>
                            </Button>
                            <p
                                role="status"
                                className="mt-2 text-sm text-muted-foreground"
                            >
                                {note || 'Or type or paste the plan below.'}
                            </p>
                            <InputError message={errors.file} />
                        </div>
                    </>
                )}
                <div className="grid gap-1.5">
                    <Label htmlFor="plan-title">Name</Label>
                    <Input
                        id="plan-title"
                        required
                        maxLength={80}
                        placeholder={
                            kind === 'diet' ? 'January diet' : 'Push pull legs'
                        }
                        value={form.data.title}
                        onChange={(e) => form.setData('title', e.target.value)}
                    />
                    <InputError message={errors.title} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    {(['starts_on', 'ends_on'] as const).map((field) => (
                        <div key={field} className="grid min-w-0 gap-1.5">
                            <Label htmlFor={field}>
                                {field === 'starts_on' ? 'Starts' : 'Ends'}
                            </Label>
                            <Input
                                id={field}
                                type="date"
                                required
                                value={form.data[field]}
                                onChange={(e) =>
                                    form.setData(field, e.target.value)
                                }
                            />
                        </div>
                    ))}
                    <div className="col-span-2 empty:hidden">
                        <InputError
                            message={errors.starts_on ?? errors.ends_on}
                        />
                    </div>
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="plan-text">The plan</Label>
                    <textarea
                        id="plan-text"
                        rows={9}
                        value={text}
                        placeholder={EXAMPLE[kind]}
                        onChange={(event) => setText(event.target.value)}
                        className="w-full rounded-xl border border-input bg-field px-3 py-2 focus-ring"
                    />
                </div>
                {text.trim() && (
                    <div className="rounded-2xl bg-accent px-4 py-2">
                        {items.length ? (
                            <Lines items={items} kind={kind} />
                        ) : (
                            <p className="py-2 text-sm">
                                {kind === 'diet'
                                    ? 'Start each meal with its name, like “Breakfast: 2 idli”.'
                                    : 'Write sets and reps after each exercise, like “Squat 4 x 10”.'}
                            </p>
                        )}
                    </div>
                )}
                <InputError message={lineError} />
                <Button
                    size="lg"
                    disabled={form.processing || reading || !items.length}
                >
                    Save plan
                </Button>
            </form>
        </Sheet>
    );
}

function PlanCard({
    plan,
    today,
    onChange,
}: {
    plan: Plan;
    today: string;
    onChange: () => void;
}) {
    const [sure, setSure] = useState(false);
    const [open, setOpen] = useState(false);

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <h2 className="font-display text-xl break-words">{plan.title}</h2>
            <p className="text-muted-foreground">
                {NAMES[plan.kind]}, {short(plan.starts_on)} to{' '}
                {short(plan.ends_on)}
                {plan.ends_on < today
                    ? ' (finished)'
                    : plan.starts_on > today
                      ? ' (not started)'
                      : ''}
            </p>
            {open && <Lines items={plan.items} kind={plan.kind} />}
            <div className="mt-3 flex flex-wrap gap-2">
                <Button
                    size="sm"
                    variant="secondary"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                >
                    {open ? 'Hide' : 'Show plan'}
                </Button>
                {plan.hasFile && (
                    <Button size="sm" variant="secondary" asChild>
                        <a
                            href={planFile.url(plan.id)}
                            target="_blank"
                            rel="noreferrer"
                        >
                            Open file
                        </a>
                    </Button>
                )}
                <Button size="sm" variant="secondary" onClick={onChange}>
                    Change
                </Button>
                <Button
                    size="sm"
                    variant={sure ? 'destructive' : 'ghost'}
                    onClick={() =>
                        sure
                            ? router.delete(destroy.url(plan.id), {
                                  preserveScroll: true,
                              })
                            : setSure(true)
                    }
                >
                    {sure ? 'Yes, delete it' : 'Delete'}
                </Button>
            </div>
        </section>
    );
}

export default function Plans({ today, plans }: Props) {
    const [editing, setEditing] = useState<Plan | 'new' | null>(null);

    return (
        <>
            <Head title="Diet and workout plans" />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <HealthHeader view="plans" today={today} />
                <section className="mb-4 rounded-3xl p-5 glass md:p-6">
                    <h2 className="font-display text-2xl">
                        Your diet and workout plans
                    </h2>
                    <p className="mt-1 max-w-[60ch] text-muted-foreground">
                        Add a plan with its start and end date. Each day’s meals
                        and exercises then wait for you to tick off.
                    </p>
                    <Button className="mt-4" onClick={() => setEditing('new')}>
                        Add a plan
                    </Button>
                </section>
                <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                    {plans.map((plan) => (
                        <PlanCard
                            key={plan.id}
                            plan={plan}
                            today={today}
                            onChange={() => setEditing(plan)}
                        />
                    ))}
                </div>
            </div>
            {editing && (
                <PlanSheet
                    plan={editing === 'new' ? null : editing}
                    today={today}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    );
}
