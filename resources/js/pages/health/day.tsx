import { Head, Link, router, useForm } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useState } from 'react';
import Choice from '@/components/choice';
import HealthHeader from '@/components/health-header';
import InputError from '@/components/input-error';
import { SmallTrain } from '@/components/scene';
import Sheet from '@/components/sheet';
import TickRow from '@/components/tick-row';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import WaterTower from '@/components/water-tower';
import { portion, readFoods } from '@/lib/foods';
import { count, kilos, litres, protein } from '@/lib/health';
import { SLOTS } from '@/lib/plan-text';
import {
    eat,
    planned,
    targets as saveTargets,
    uneat,
    update,
} from '@/routes/health';
import { index as plans } from '@/routes/plans';
import type {
    Food,
    HealthRecord,
    HealthTargets,
    Meal,
    PlanDay,
    Slot,
} from '@/types';

type Props = {
    date: string;
    today: string;
    day: HealthRecord;
    lastWeight: number | null;
    targets: HealthTargets;
    meals: Meal[];
    plan: PlanDay | null;
    known: Food[];
};

const stay = { preserveScroll: true, preserveState: true } as const;

/** The meal it is now, so adding food rarely needs a second tap. */
function slotNow(): Slot {
    const hour = new Date().getHours();

    return hour < 11
        ? 'breakfast'
        : hour < 16
          ? 'lunch'
          : hour < 19
            ? 'snack'
            : 'dinner';
}

function AddFood({ date, known }: Pick<Props, 'date' | 'known'>) {
    const [slot, setSlot] = useState<Slot>(slotNow);
    const [text, setText] = useState('');
    const [typed, setTyped] = useState<Record<string, string>>({});
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const foods = readFoods(text, known).map((food) => ({
        ...food,
        kcal: typed[food.name]
            ? Math.round(Number(typed[food.name])) || 0
            : food.kcal,
    }));
    const read = readFoods(text, known);

    return (
        <form
            className="mt-4 border-t pt-4"
            onSubmit={(event) => {
                event.preventDefault();

                if (!foods.length) {
                    return;
                }

                router.post(
                    eat.url(date),
                    { slot, items: foods },
                    {
                        ...stay,
                        onStart: () => setBusy(true),
                        onFinish: () => setBusy(false),
                        onError: (errors) =>
                            setError(Object.values(errors)[0] ?? ''),
                        onSuccess: () => {
                            setText('');
                            setTyped({});
                            setError('');
                        },
                    },
                );
            }}
        >
            <div className="grid grid-cols-4 gap-1.5">
                {SLOTS.map((item) => (
                    <Choice
                        key={item.key}
                        picked={slot === item.key}
                        onPick={() => setSlot(item.key)}
                        className="px-1"
                    >
                        {item.label}
                    </Choice>
                ))}
            </div>
            <div className="mt-2 flex gap-2">
                <Input
                    value={text}
                    maxLength={300}
                    aria-label="What did you eat?"
                    autoComplete="off"
                    placeholder="2 idli, 1 cup sambar, coffee"
                    onChange={(event) => setText(event.target.value)}
                />
                <Button disabled={busy || !foods.length}>Add</Button>
            </div>
            {foods.map((food, i) => (
                <div
                    key={i}
                    className="flex min-h-11 items-center justify-between gap-3 text-sm"
                >
                    <span className="min-w-0 truncate">
                        {food.name}, {portion(food)}
                    </span>
                    {read[i].kcal !== null ? (
                        <span className="shrink-0 tabular-nums">
                            about {read[i].kcal} kcal
                        </span>
                    ) : (
                        <span className="flex shrink-0 items-center gap-2">
                            <Input
                                inputMode="numeric"
                                className="h-9 w-20"
                                aria-label={`Calories in ${food.name}`}
                                value={typed[food.name] ?? ''}
                                onChange={(event) =>
                                    setTyped({
                                        ...typed,
                                        [food.name]: event.target.value.replace(
                                            /\D/g,
                                            '',
                                        ),
                                    })
                                }
                            />
                            kcal
                        </span>
                    )}
                </div>
            ))}
            {read.some((food) => food.kcal === null) && (
                <p className="text-sm text-muted-foreground">
                    Type the calories once and Summit remembers them. Leave it
                    empty if you don’t know.
                </p>
            )}
            <InputError message={error} />
        </form>
    );
}

function FoodCard({ date, meals, plan, targets, known }: Props) {
    const goal =
        targets.kcal ??
        (plan?.items.reduce((sum, item) => sum + (item.kcal ?? 0), 0) || null);
    const eaten = meals.reduce((sum, meal) => sum + (meal.kcal ?? 0), 0);
    const grams = meals.reduce((sum, meal) => sum + (meal.protein ?? 0), 0);
    const unknown = meals.filter((meal) => meal.kcal === null).length;
    const left = goal === null ? null : goal - eaten;

    return (
        <section className="rounded-3xl p-5 glass md:p-6">
            <p className="font-display text-5xl leading-none">
                {count(eaten)}{' '}
                <span className="text-2xl text-muted-foreground">kcal</span>
            </p>
            {goal !== null && left !== null && (
                <>
                    <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-track">
                        <div
                            className={`h-full rounded-full ${left < 0 ? 'bg-late' : 'bg-primary'}`}
                            style={{
                                width: `${Math.min(100, (eaten / goal) * 100)}%`,
                            }}
                        />
                    </div>
                    <p className="mt-2">
                        {left < 0
                            ? `${count(-left)} over your ${count(goal)} kcal target`
                            : `${count(left)} left of ${count(goal)} kcal`}
                    </p>
                </>
            )}
            <p className="text-muted-foreground">
                {protein(grams)} protein
                {targets.protein !== null && ` of ${protein(targets.protein)}`}
                {unknown > 0 &&
                    `. ${unknown} ${unknown === 1 ? 'food has' : 'foods have'} no calories yet.`}
            </p>

            {plan && (
                <p className="mt-4 text-sm text-muted-foreground">
                    {plan.title}, day {plan.dayNumber} of {plan.days}. Tick what
                    you eat.
                </p>
            )}
            {SLOTS.map(({ key, label }) => {
                const planItems =
                    plan?.items.filter((item) => item.slot === key) ?? [];
                const ids = new Set(planItems.map((item) => item.id));
                // Eaten from the plan shows on its own line, not twice.
                const extra = meals.filter(
                    (meal) =>
                        meal.slot === key &&
                        !(meal.plan_item_id && ids.has(meal.plan_item_id)),
                );

                if (!planItems.length && !extra.length) {
                    return null;
                }

                return (
                    <div key={key} className="mt-3">
                        <h2 className="font-display text-lg">{label}</h2>
                        {planItems.map((item) => {
                            const done = meals.find(
                                (meal) => meal.plan_item_id === item.id,
                            );

                            return (
                                <TickRow
                                    key={item.id}
                                    title={[item.name, portion(item)]
                                        .filter(Boolean)
                                        .join(', ')}
                                    done={!!done}
                                    onToggle={() =>
                                        done
                                            ? router.delete(
                                                  uneat.url(done.id),
                                                  stay,
                                              )
                                            : router.post(
                                                  planned.url({
                                                      date,
                                                      item: item.id,
                                                  }),
                                                  {},
                                                  stay,
                                              )
                                    }
                                    aside={
                                        item.kcal !== null && (
                                            <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                                                {item.kcal} kcal
                                            </span>
                                        )
                                    }
                                />
                            );
                        })}
                        {extra.map((meal) => (
                            <div
                                key={meal.id}
                                className="flex min-h-11 items-center gap-2"
                            >
                                <span className="min-w-0 flex-1 break-words">
                                    {meal.name}, {portion(meal)}
                                </span>
                                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                                    {meal.kcal === null
                                        ? 'no calories'
                                        : `${meal.kcal} kcal`}
                                </span>
                                <button
                                    type="button"
                                    aria-label={`Remove ${meal.name}`}
                                    onClick={() =>
                                        router.delete(uneat.url(meal.id), stay)
                                    }
                                    className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground focus-ring hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                );
            })}
            <AddFood key={date} date={date} known={known} />
            {!plan && (
                <p className="mt-3 text-sm text-muted-foreground">
                    Have a diet plan?{' '}
                    <Link
                        href={plans.url()}
                        className="rounded underline underline-offset-4 focus-ring"
                    >
                        Upload it
                    </Link>{' '}
                    and tick off each meal here.
                </p>
            )}
        </section>
    );
}

function Water({ date, day, targets }: Props) {
    const drink = (water: number) =>
        router.put(update.url(date), { water: Math.max(0, water) }, stay);

    return (
        <section className="flex items-center gap-5 rounded-3xl p-5 glass md:px-6">
            <WaterTower part={day.water / targets.water} />
            <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg">Water</h2>
                <p className="font-display text-3xl">{litres(day.water)}</p>
                <p className="text-sm text-muted-foreground">
                    {day.water >= targets.water
                        ? `Past your ${litres(targets.water)} target`
                        : `${litres(targets.water - day.water)} to go`}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                    {[250, 500].map((ml) => (
                        <Button
                            key={ml}
                            size="sm"
                            variant="secondary"
                            onClick={() => drink(day.water + ml)}
                        >
                            +{ml} ml
                        </Button>
                    ))}
                    {day.water > 0 && (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => drink(day.water - 250)}
                        >
                            −250
                        </Button>
                    )}
                </div>
            </div>
        </section>
    );
}

function NumberLine({
    date,
    field,
    value,
    label,
    placeholder,
}: {
    date: string;
    field: 'steps' | 'weight';
    value: string;
    label: string;
    placeholder: string;
}) {
    const form = useForm({ [field]: value });

    return (
        <form
            className="mt-3"
            onSubmit={(event) => {
                event.preventDefault();
                form.put(update.url(date), stay);
            }}
        >
            <div className="flex gap-2">
                <Input
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={label}
                    placeholder={placeholder}
                    value={form.data[field]}
                    onChange={(event) =>
                        form.setData(
                            field,
                            event.target.value.replace(/[^\d.]/g, ''),
                        )
                    }
                />
                <Button
                    variant="secondary"
                    disabled={form.processing || form.data[field] === value}
                >
                    Save
                </Button>
            </div>
            <InputError message={form.errors[field]} />
        </form>
    );
}

function Steps({ date, day, targets }: Props) {
    const part = Math.min(1, (day.steps ?? 0) / targets.steps);

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <h2 className="font-display text-lg">Steps</h2>
            <p className="font-display text-3xl">{count(day.steps ?? 0)}</p>
            <p className="text-sm text-muted-foreground">
                {part === 1
                    ? `Past your ${count(targets.steps)} target`
                    : `${count(targets.steps - (day.steps ?? 0))} to go`}
            </p>
            <div aria-hidden className="relative mt-9 h-2">
                <div className="absolute inset-0 rail" />
                <div className="absolute inset-y-0 right-16 left-0">
                    <div
                        className="absolute bottom-1.5 w-16 transition-[left] duration-700 ease-in-out motion-reduce:transition-none"
                        style={{ left: `${part * 100}%` }}
                    >
                        <SmallTrain />
                    </div>
                </div>
            </div>
            <NumberLine
                key={`${date}${day.steps}`}
                date={date}
                field="steps"
                value={day.steps === null ? '' : String(day.steps)}
                label="Steps on this day"
                placeholder="6500"
            />
        </section>
    );
}

function Weight({ date, day, lastWeight, targets }: Props) {
    const toGo =
        targets.weight !== null && lastWeight !== null
            ? lastWeight - targets.weight
            : null;

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <h2 className="font-display text-lg">Body weight</h2>
            {lastWeight !== null && (
                <p className="font-display text-3xl">{kilos(lastWeight)}</p>
            )}
            <p className="text-sm text-muted-foreground">
                {lastWeight === null
                    ? 'Add it once or twice a week to see the trend.'
                    : toGo === null
                      ? day.weight === null
                          ? 'The last one you added'
                          : 'Added on this day'
                      : toGo === 0
                        ? 'At your target'
                        : `${kilos(Math.abs(toGo))} ${toGo > 0 ? 'above' : 'below'} your target`}
            </p>
            <NumberLine
                key={`${date}${day.weight}`}
                date={date}
                field="weight"
                value={day.weight === null ? '' : String(day.weight / 1000)}
                label="Weight in kilograms"
                placeholder="68.5"
            />
        </section>
    );
}

function TargetsSheet({
    targets,
    onClose,
}: {
    targets: HealthTargets;
    onClose: () => void;
}) {
    const text = (value: number | null, by = 1) =>
        value === null ? '' : String(value / by);
    const form = useForm({
        water: text(targets.water),
        steps: text(targets.steps),
        kcal: text(targets.kcal),
        protein: text(targets.protein, 10),
        weight: text(targets.weight, 1000),
    });
    const fields = [
        ['water', 'Water, in ml'],
        ['steps', 'Steps'],
        ['kcal', 'Calories'],
        ['protein', 'Protein, in grams'],
        ['weight', 'Weight to reach, in kg'],
    ] as const;

    return (
        <Sheet title="Daily targets" onClose={onClose}>
            <form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put(saveTargets.url(), {
                        ...stay,
                        onSuccess: onClose,
                    });
                }}
            >
                {fields.map(([field, label]) => (
                    <div key={field} className="grid gap-1.5">
                        <Label htmlFor={field}>{label}</Label>
                        <Input
                            id={field}
                            inputMode="decimal"
                            autoComplete="off"
                            value={form.data[field]}
                            onChange={(event) =>
                                form.setData(field, event.target.value)
                            }
                        />
                        {field === 'kcal' && (
                            <p className="text-sm text-muted-foreground">
                                Leave it empty to use your diet plan’s own
                                total.
                            </p>
                        )}
                        <InputError message={form.errors[field]} />
                    </div>
                ))}
                <Button size="lg" disabled={form.processing}>
                    Save targets
                </Button>
            </form>
        </Sheet>
    );
}

export default function HealthDay(props: Props) {
    const [aiming, setAiming] = useState(false);

    return (
        <>
            <Head title="Health" />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <HealthHeader
                    view="day"
                    date={props.date}
                    today={props.today}
                />
                <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.25fr_1fr]">
                    <FoodCard {...props} />
                    <div className="grid min-w-0 grid-cols-1 gap-4">
                        <Water {...props} />
                        <Steps {...props} />
                        <Weight {...props} />
                        <Button
                            variant="secondary"
                            onClick={() => setAiming(true)}
                        >
                            Change daily targets
                        </Button>
                    </div>
                </div>
            </div>
            {aiming && (
                <TargetsSheet
                    targets={props.targets}
                    onClose={() => setAiming(false)}
                />
            )}
        </>
    );
}
