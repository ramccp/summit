import { Head, Link, router, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState } from 'react';
import AddLine from '@/components/add-line';
import CaptureLine from '@/components/capture-line';
import DueList from '@/components/due-list';
import EntryForm from '@/components/entry-form';
import EntryRow from '@/components/entry-row';
import { useQuickAdd } from '@/components/quick-add';
import Rupee from '@/components/rupee';
import { HillScene } from '@/components/scene';
import Sheet from '@/components/sheet';
import TaskDialog from '@/components/task-dialog';
import TickRow from '@/components/tick-row';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addDays, dueLabel, formatDay } from '@/lib/dates';
import { litres } from '@/lib/health';
import { rupees } from '@/lib/money';
import {
    bills as billsRoute,
    group as groupRoute,
    gym as gymRoute,
    health as healthRoute,
    today as dayRoute,
} from '@/routes';
import {
    destroy as destroyGoal,
    store as storeGoal,
    update as updateGoal,
} from '@/routes/goals';
import { update as updateHealth } from '@/routes/health';
import { update as updatePriority } from '@/routes/priority';
import { store as storeTask, update as updateTask } from '@/routes/tasks';
import type {
    Due,
    Entry,
    GroupTotals,
    HealthTargets,
    MonthTotals,
    Task,
} from '@/types';

type Props = {
    date: string;
    today: string;
    priority: { title: string; done: boolean } | null;
    goals: { id: number; title: string; done: boolean }[];
    tasks: Task[];
    week: { date: string; done: number; total: number }[];
    spent: Entry[];
    budget: MonthTotals;
    groupMoney: GroupTotals | null;
    dues: Due[];
    health: {
        water: number;
        steps: number | null;
        kcal: number;
        sets: number;
        targets: HealthTargets;
    } | null;
    remembered: Record<string, number>;
};

const stay = { preserveScroll: true, preserveState: true } as const;

function greeting(): string {
    const hour = new Date().getHours();

    if (hour >= 5 && hour < 12) {
        return 'Good morning';
    }

    return hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
}

function rideLine(done: number, total: number): string {
    if (total === 0) {
        return 'Nothing planned yet. Add one thing and the train sets off.';
    }

    if (done === total) {
        return `All ${total} done. You are at the top.`;
    }

    return `${done} of ${total} done, ${total - done} more ${total - done === 1 ? 'stop' : 'stops'} to the top.`;
}

function Priority({ date, priority }: Pick<Props, 'date' | 'priority'>) {
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(priority?.title ?? '');
    const url = updatePriority.url(date);

    return (
        <section className="rounded-3xl p-5 glass md:col-span-2 md:px-6">
            <h2 className="font-display text-lg">Top priority</h2>
            {priority && !editing ? (
                <TickRow
                    className="text-lg"
                    title={priority.title}
                    done={priority.done}
                    onToggle={() =>
                        router.put(url, { done: !priority.done }, stay)
                    }
                    onOpen={() => {
                        setTitle(priority.title);
                        setEditing(true);
                    }}
                />
            ) : (
                <form
                    className="mt-3 flex gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        router.put(
                            url,
                            { title },
                            { ...stay, onSuccess: () => setEditing(false) },
                        );
                    }}
                >
                    <Input
                        autoFocus={editing}
                        value={title}
                        maxLength={200}
                        aria-label="Top priority"
                        placeholder="The one thing that matters most"
                        onChange={(event) => setTitle(event.target.value)}
                    />
                    <Button disabled={!editing && !title.trim()}>
                        {editing ? 'Save' : 'Set'}
                    </Button>
                </form>
            )}
        </section>
    );
}

/** Seven hills, one per day: as tall as the day was full, as filled as it got done. */
function Week({ week, date, today }: Pick<Props, 'week' | 'date' | 'today'>) {
    const most = Math.max(4, ...week.map((day) => day.total));

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <h2 className="font-display text-lg">This week</h2>
            <div className="mt-3 grid grid-cols-7">
                {week.map((day) => {
                    const height = 5 + (day.total / most) * 40;
                    const filled = day.total ? day.done / day.total : 0;

                    return (
                        <Link
                            key={day.date}
                            href={dayRoute.url(day.date)}
                            aria-current={
                                day.date === date ? 'date' : undefined
                            }
                            aria-label={`${formatDay(day.date)}: ${day.total ? `${day.done} of ${day.total} done` : 'nothing planned'}`}
                            className="flex flex-col items-center gap-1 rounded-xl py-2 text-xs text-muted-foreground focus-ring aria-[current]:bg-accent aria-[current]:text-foreground"
                        >
                            <svg
                                viewBox="0 0 40 48"
                                className="w-full max-w-16"
                                aria-hidden
                            >
                                <clipPath id={`done-${day.date}`}>
                                    <rect
                                        width="40"
                                        x="0"
                                        y={48 - height * filled}
                                        height={height * filled}
                                    />
                                </clipPath>
                                <path
                                    d={`M0 48C10 48 11 ${48 - height} 20 ${48 - height}S30 48 40 48Z`}
                                    fill="var(--track)"
                                />
                                <path
                                    d={`M0 48C10 48 11 ${48 - height} 20 ${48 - height}S30 48 40 48Z`}
                                    fill="var(--primary)"
                                    clipPath={`url(#done-${day.date})`}
                                />
                            </svg>
                            <span
                                className={
                                    day.date === today ? 'font-semibold' : ''
                                }
                            >
                                {formatDay(day.date, { weekday: 'short' })}
                            </span>
                        </Link>
                    );
                })}
            </div>
        </section>
    );
}

function DayMoney({
    spent,
    budget,
    groupMoney,
    isToday,
}: Pick<Props, 'spent' | 'budget' | 'groupMoney'> & { isToday: boolean }) {
    const add = useQuickAdd();
    const { money } = usePage().props;
    const [editing, setEditing] = useState<Entry | null>(null);
    const total = spent.reduce((sum, entry) => sum + entry.amount, 0);

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 className="font-display text-lg">Spent</h2>
                    <p className="mt-1 font-display text-3xl">
                        <Rupee paise={total} />
                    </p>
                </div>
                <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => add('expense')}
                >
                    Add expense
                </Button>
            </div>
            {isToday && budget.limit > 0 && (
                <p
                    className={`mt-1 text-sm ${budget.left < 0 ? 'font-medium text-late' : 'text-muted-foreground'}`}
                >
                    {budget.left < 0
                        ? `This month is ${rupees(-budget.left)} over budget.`
                        : budget.daysLeft === 1
                          ? `${rupees(budget.left)} of the budget left on the last day of the month.`
                          : `${rupees(budget.left)} of the budget left, about ${rupees(budget.perDay ?? 0)} a day.`}
                </p>
            )}
            {isToday && money?.group && groupMoney && groupMoney.cap > 0 && (
                <p className="mt-1 text-sm">
                    <Link
                        href={groupRoute.url()}
                        className={`rounded underline underline-offset-4 focus-ring ${groupMoney.left < 0 ? 'font-medium text-late' : ''}`}
                    >
                        {groupMoney.left < 0
                            ? `${money.group.name} is ${rupees(-groupMoney.left)} over its cap`
                            : `${money.group.name} has ${rupees(groupMoney.left)} left this month`}
                    </Link>
                </p>
            )}
            {spent.length > 0 && (
                <div className="mt-2">
                    {spent.map((entry) => (
                        <EntryRow
                            key={entry.id}
                            entry={entry}
                            onOpen={() => setEditing(entry)}
                        />
                    ))}
                </div>
            )}
            {editing && (
                <Sheet title="Edit expense" onClose={() => setEditing(null)}>
                    <EntryForm
                        kind={editing.kind}
                        entry={editing}
                        onDone={() => setEditing(null)}
                    />
                </Sheet>
            )}
        </section>
    );
}

function DayHealth({
    date,
    health,
}: {
    date: string;
    health: NonNullable<Props['health']>;
}) {
    const { water, steps, kcal, sets, targets } = health;
    const rows = [
        {
            label: 'Water',
            value: `${litres(water)} of ${litres(targets.water)}`,
            href: healthRoute.url(date),
        },
        {
            label: 'Steps',
            value: steps === null ? 'Not added' : steps.toLocaleString('en-IN'),
            href: healthRoute.url(date),
        },
        {
            label: 'Food',
            value: `${kcal.toLocaleString('en-IN')} kcal`,
            href: healthRoute.url(date),
        },
        {
            label: 'Gym',
            value: sets ? `${sets} ${sets === 1 ? 'set' : 'sets'}` : 'No sets',
            href: gymRoute.url(date),
        },
    ];

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg">Health</h2>
                <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                        router.put(
                            updateHealth.url(date),
                            { water: water + 250 },
                            stay,
                        )
                    }
                >
                    Drank a glass
                </Button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-6">
                {rows.map((row) => (
                    <Link
                        key={row.label}
                        href={row.href}
                        className="-mx-2 rounded-xl px-2 py-1.5 focus-ring hover:bg-accent/60"
                    >
                        <span className="block text-sm text-muted-foreground">
                            {row.label}
                        </span>
                        <span className="font-medium tabular-nums">
                            {row.value}
                        </span>
                    </Link>
                ))}
            </div>
        </section>
    );
}

export default function Today(props: Props) {
    const { date, today, priority, goals, tasks, week, spent, budget } = props;
    const { auth } = usePage().props;
    const [open, setOpen] = useState<Task | null>(null);
    const isToday = date === today;
    const total = goals.length + tasks.length + (priority ? 1 : 0);
    const done =
        goals.filter((goal) => goal.done).length +
        tasks.filter((task) => task.done_on).length +
        (priority?.done ? 1 : 0);

    return (
        <>
            <Head title={isToday ? 'Today' : formatDay(date)} />

            <div className="absolute inset-x-0 top-0 h-[34rem] overflow-hidden sky md:h-[36rem]">
                <HillScene total={total} done={done} />
            </div>

            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <header className="flex h-[31.5rem] flex-col items-start gap-3 pt-5 md:h-[28rem] md:pt-2">
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center">
                            <Link
                                href={dayRoute.url(addDays(date, -1))}
                                aria-label="Previous day"
                                className="-ml-3 grid size-11 place-items-center rounded-full focus-ring"
                            >
                                <ChevronLeft className="size-5" />
                            </Link>
                            <span className="text-[0.95rem] font-medium">
                                {formatDay(date)}
                            </span>
                            <Link
                                href={dayRoute.url(addDays(date, 1))}
                                aria-label="Next day"
                                className="grid size-11 place-items-center rounded-full focus-ring"
                            >
                                <ChevronRight className="size-5" />
                            </Link>
                            {!isToday && (
                                <Link
                                    href={dayRoute.url()}
                                    className="rounded-full px-3 py-1.5 text-sm focus-ring glass"
                                >
                                    Back to today
                                </Link>
                            )}
                        </div>
                    </div>
                    <h1 className="max-w-[14ch] font-display text-4xl leading-[1.08] md:text-6xl">
                        {isToday
                            ? `${greeting()}, ${auth.user.name.split(' ')[0]}`
                            : formatDay(date, {
                                  day: 'numeric',
                                  month: 'long',
                              })}
                    </h1>
                    <p className="mb-1 max-w-[34ch] md:text-lg">
                        {rideLine(done, total)}
                    </p>
                    <CaptureLine
                        key={date}
                        day={date}
                        remembered={props.remembered}
                    />
                </header>

                <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
                    <Priority key={date} date={date} priority={priority} />

                    <div className="grid min-w-0 grid-cols-1 gap-4">
                        <section className="rounded-3xl p-5 glass md:px-6">
                            <h2 className="mb-2 font-display text-lg">Tasks</h2>
                            {tasks.map((task) => (
                                <TickRow
                                    key={task.id}
                                    title={task.title}
                                    done={task.done_on !== null}
                                    onToggle={() =>
                                        router.patch(
                                            updateTask.url(task.id),
                                            { done: task.done_on === null },
                                            stay,
                                        )
                                    }
                                    onOpen={() => setOpen(task)}
                                    aside={
                                        task.due_on &&
                                        task.due_on < date &&
                                        !task.done_on && (
                                            <span className="shrink-0 text-sm text-late">
                                                {dueLabel(task.due_on, today)}
                                            </span>
                                        )
                                    }
                                />
                            ))}
                            <div className="mt-2">
                                <AddLine
                                    key={date}
                                    label="New task"
                                    placeholder={
                                        isToday
                                            ? 'Add a task for today'
                                            : 'Add a task for this day'
                                    }
                                    url={storeTask.url()}
                                    extra={{ due_on: date }}
                                />
                            </div>
                        </section>
                        {props.dues.length > 0 && (
                            <section className="rounded-3xl p-5 glass md:px-6">
                                <div className="mb-1 flex items-center justify-between gap-3">
                                    <h2 className="font-display text-lg">
                                        To pay and receive
                                    </h2>
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        asChild
                                    >
                                        <Link href={billsRoute.url()}>
                                            All bills
                                        </Link>
                                    </Button>
                                </div>
                                <DueList dues={props.dues} today={today} />
                            </section>
                        )}
                        {date <= today && (
                            <DayMoney
                                groupMoney={props.groupMoney}
                                spent={spent}
                                budget={budget}
                                isToday={isToday}
                            />
                        )}
                    </div>

                    <div className="grid min-w-0 grid-cols-1 gap-4">
                        <section className="rounded-3xl p-5 glass md:px-6">
                            <h2 className="mb-2 font-display text-lg">
                                Goals of the day
                            </h2>
                            {goals.map((goal) => (
                                <TickRow
                                    key={goal.id}
                                    title={goal.title}
                                    done={goal.done}
                                    onToggle={() =>
                                        router.patch(
                                            updateGoal.url(goal.id),
                                            { done: !goal.done },
                                            stay,
                                        )
                                    }
                                    aside={
                                        <button
                                            type="button"
                                            aria-label={`Remove goal: ${goal.title}`}
                                            onClick={() =>
                                                router.delete(
                                                    destroyGoal.url(goal.id),
                                                    stay,
                                                )
                                            }
                                            className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground focus-ring hover:text-foreground"
                                        >
                                            <X className="size-4" />
                                        </button>
                                    }
                                />
                            ))}
                            <div className="mt-2">
                                <AddLine
                                    key={date}
                                    label="New goal"
                                    placeholder="Read 20 pages"
                                    url={storeGoal.url()}
                                    extra={{ day: date }}
                                />
                            </div>
                        </section>

                        {props.health && (
                            <DayHealth date={date} health={props.health} />
                        )}

                        <Week week={week} date={date} today={today} />
                    </div>
                </div>
            </div>

            {open && (
                <TaskDialog
                    task={open}
                    today={today}
                    onClose={() => setOpen(null)}
                />
            )}
        </>
    );
}
