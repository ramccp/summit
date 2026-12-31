import { Head, Link, useForm } from '@inertiajs/react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import CategoryIcon from '@/components/category-icon';
import DotDays from '@/components/dot-days';
import EntryForm from '@/components/entry-form';
import EntryRow from '@/components/entry-row';
import InputError from '@/components/input-error';
import { useQuickAdd } from '@/components/quick-add';
import Rupee from '@/components/rupee';
import Sheet from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addDays, dueLabel, formatDay } from '@/lib/dates';
import { holding, rupees, typed } from '@/lib/money';
import { money as moneyRoute } from '@/routes';
import { update as saveBudgets } from '@/routes/budgets';
import { setup } from '@/routes/money';
import type {
    AccountWithBalance,
    BudgetRow,
    Category,
    Entry,
    MonthTotals,
    QuickMoney,
} from '@/types';

type Props = {
    month: string;
    today: string;
    totals: MonthTotals;
    budgets: BudgetRow[];
    limits: Record<number, number>;
    accounts: AccountWithBalance[];
    entries: Entry[];
    money: QuickMoney;
};

const monthName = (month: string) =>
    formatDay(`${month}-01`, { month: 'long' });

/** Below, at or over the limit, in words as well as in the bar. */
function budgetLine(row: BudgetRow, daysLeft: number | null): string {
    if (!row.limit) {
        return 'No limit set';
    }

    const left = row.limit - row.spent;

    if (left < 0) {
        return `${rupees(-left)} over the limit`;
    }

    const perDay = daysLeft ? Math.floor(left / daysLeft / 100) * 100 : 0;

    return perDay && daysLeft !== 1
        ? `${rupees(left)} left, about ${rupees(perDay)} a day`
        : `${rupees(left)} left`;
}

function BudgetItem({
    row,
    daysLeft,
    entries,
    onOpen,
}: {
    row: BudgetRow;
    daysLeft: number | null;
    entries: Entry[];
    onOpen: (entry: Entry) => void;
}) {
    const [open, setOpen] = useState(false);
    const over = row.limit > 0 && row.spent > row.limit;

    return (
        <div>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="-mx-2 grid w-[calc(100%+1rem)] grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-xl px-2 py-2.5 text-left focus-ring hover:bg-accent/60"
            >
                <CategoryIcon name={row.icon} />
                <span className="flex min-w-0 flex-wrap justify-between gap-x-3">
                    <span>{row.name}</span>
                    <span className="tabular-nums">
                        <span className="font-medium">{rupees(row.spent)}</span>
                        {row.limit > 0 && (
                            <span className="text-muted-foreground">
                                {' '}
                                of {rupees(row.limit)}
                            </span>
                        )}
                    </span>
                </span>
                <ChevronDown
                    className={`size-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
                />
                <span className="col-start-2">
                    {row.limit > 0 && (
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                            <span
                                className={`block h-full rounded-full ${over ? 'bg-late' : 'bg-primary'}`}
                                style={{
                                    width: `${Math.min(100, (row.spent / row.limit) * 100)}%`,
                                }}
                            />
                        </span>
                    )}
                    <span
                        className={`mt-1 block text-sm ${over ? 'font-medium text-late' : 'text-muted-foreground'}`}
                    >
                        {budgetLine(row, daysLeft)}
                    </span>
                </span>
            </button>
            {open && (
                <div className="mb-2 ml-8">
                    {entries.length ? (
                        entries.map((entry) => (
                            <EntryRow
                                key={entry.id}
                                entry={entry}
                                showDay
                                onOpen={() => onOpen(entry)}
                            />
                        ))
                    ) : (
                        <p className="pb-2 text-sm text-muted-foreground">
                            Nothing spent on this yet.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

function BudgetDialog({
    month,
    categories,
    limits,
    onClose,
}: {
    month: string;
    categories: Category[];
    limits: Record<number, number>;
    onClose: () => void;
}) {
    const form = useForm({
        limits: Object.fromEntries(
            categories.map((category) => [
                category.id,
                limits[category.id] ? typed(limits[category.id]) : '',
            ]),
        ) as Record<string, string>,
    });
    const errors = form.errors as Record<string, string | undefined>;
    const sum = Object.values(form.data.limits).reduce(
        (total, value) => total + (Number(value.replace(/[,\s]/g, '')) || 0),
        0,
    );

    return (
        <Sheet title={`${monthName(month)} budget`} onClose={onClose}>
            <form
                className="grid gap-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put(saveBudgets.url(month), {
                        preserveScroll: true,
                        preserveState: true,
                        onSuccess: onClose,
                    });
                }}
            >
                <p className="text-sm text-muted-foreground">
                    Set the most you want to spend on each. Leave one empty for
                    no limit. These carry on to later months until you change
                    them.
                </p>
                {categories.map((category) => (
                    <div key={category.id}>
                        <label className="grid grid-cols-[auto_1fr_8rem] items-center gap-3">
                            <CategoryIcon name={category.icon} />
                            <span className="truncate">{category.name}</span>
                            <Input
                                inputMode="decimal"
                                autoComplete="off"
                                placeholder="No limit"
                                className="text-right"
                                value={form.data.limits[category.id]}
                                onChange={(event) =>
                                    form.setData('limits', {
                                        ...form.data.limits,
                                        [category.id]: event.target.value,
                                    })
                                }
                            />
                        </label>
                        <InputError
                            message={errors[`limits.${category.id}`]}
                            className="mt-1 text-right"
                        />
                    </div>
                ))}
                <div className="sticky -bottom-5 -mx-5 flex items-center justify-between gap-3 border-t bg-background px-5 py-4 sm:-bottom-6 sm:-mx-6 sm:px-6">
                    <span>
                        Total{' '}
                        <span className="font-medium tabular-nums">
                            {rupees(Math.round(sum * 100))}
                        </span>
                    </span>
                    <Button disabled={form.processing}>Save budget</Button>
                </div>
            </form>
        </Sheet>
    );
}

export default function MoneyPage({
    month,
    today,
    totals,
    budgets,
    limits,
    accounts,
    entries,
    money,
}: Props) {
    const add = useQuickAdd();
    const [editing, setEditing] = useState<Entry | null>(null);
    const [budgeting, setBudgeting] = useState(false);
    const [day, setDay] = useState<string | null>(null);
    const picked = day?.startsWith(month) ? day : null;
    const listed = picked
        ? entries.filter((entry) => entry.happened_on === picked)
        : entries;
    const days = [...new Set(listed.map((entry) => entry.happened_on))];
    const thisMonth = today.slice(0, 7);
    const have = accounts.filter((a) => a.kind !== 'card');
    const cards = accounts.filter((a) => a.kind === 'card');
    const total = (list: AccountWithBalance[]) =>
        list.reduce((sum, account) => sum + account.balance, 0);
    const owed = -total(cards);
    const categories = money.categories
        .filter((c) => c.kind === 'expense' && !c.archived)
        .sort((a, b) => a.id - b.id);

    return (
        <>
            <Head title={`Money, ${monthName(month)}`} />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-6 pb-6 md:pt-4">
                    <div>
                        <div className="-ml-3 flex items-center">
                            <Link
                                href={moneyRoute.url(
                                    addDays(`${month}-01`, -1).slice(0, 7),
                                )}
                                aria-label="Previous month"
                                className="grid size-11 place-items-center rounded-full focus-ring"
                            >
                                <ChevronLeft className="size-5" />
                            </Link>
                            <span className="text-[0.95rem] font-medium">
                                {formatDay(`${month}-01`, {
                                    month: 'long',
                                    year: 'numeric',
                                })}
                            </span>
                            <Link
                                href={moneyRoute.url(
                                    addDays(`${month}-28`, 4).slice(0, 7),
                                )}
                                aria-label="Next month"
                                className="grid size-11 place-items-center rounded-full focus-ring"
                            >
                                <ChevronRight className="size-5" />
                            </Link>
                            {month !== thisMonth && (
                                <Link
                                    href={moneyRoute.url()}
                                    className="rounded-full px-3 py-1.5 text-sm focus-ring glass"
                                >
                                    This month
                                </Link>
                            )}
                        </div>
                        <h1 className="font-display text-4xl md:text-5xl">
                            Money
                        </h1>
                    </div>
                </header>

                <section className="rounded-3xl p-5 glass md:p-6">
                    <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[minmax(15rem,auto)_1fr]">
                        <div>
                            <p className="font-display text-5xl leading-none">
                                <Rupee paise={totals.spent} />
                            </p>
                            <p className="mt-2">
                                spent in {monthName(month)}
                                {totals.received > 0 &&
                                    `, ${rupees(totals.received)} received`}
                            </p>
                            {totals.limit > 0 && (
                                <p
                                    className={`mt-3 ${totals.left < 0 ? 'font-medium text-late' : ''}`}
                                >
                                    {totals.left < 0
                                        ? `${rupees(-totals.left)} over your budget of ${rupees(totals.limit)}.`
                                        : `${rupees(totals.left)} left of your ${rupees(totals.limit)} budget.`}
                                </p>
                            )}
                            {totals.perDay !== null && totals.perDay > 0 && (
                                <p className="text-muted-foreground">
                                    {totals.daysLeft === 1
                                        ? 'This is the last day of the month.'
                                        : `Safe to spend ${rupees(totals.perDay)} a day for ${totals.daysLeft} days.`}
                                </p>
                            )}
                        </div>
                        <DotDays
                            month={month}
                            today={today}
                            entries={entries}
                            picked={picked}
                            onPick={setDay}
                        />
                    </div>
                </section>

                <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1fr_1.1fr]">
                    <div className="grid gap-4">
                        <section className="rounded-3xl p-5 glass md:px-6">
                            <div className="mb-1 flex items-center justify-between gap-3">
                                <h2 className="font-display text-lg">Budget</h2>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => setBudgeting(true)}
                                >
                                    {totals.limit
                                        ? 'Change limits'
                                        : 'Set limits'}
                                </Button>
                            </div>
                            {budgets.length === 0 && (
                                <p className="py-2 text-muted-foreground">
                                    Set a limit for each category and see what
                                    is left as you spend.
                                </p>
                            )}
                            {budgets.map((row) => (
                                <BudgetItem
                                    key={`${month}-${row.id}`}
                                    row={row}
                                    daysLeft={totals.daysLeft}
                                    entries={entries.filter(
                                        (entry) =>
                                            entry.kind === 'expense' &&
                                            entry.category_id === row.id,
                                    )}
                                    onOpen={setEditing}
                                />
                            ))}
                        </section>

                        <section className="rounded-3xl p-5 glass md:px-6">
                            <div className="mb-1 flex items-center justify-between gap-3">
                                <h2 className="font-display text-lg">
                                    Accounts
                                </h2>
                                <Button size="sm" variant="secondary" asChild>
                                    <Link href={setup.url()}>
                                        Accounts and categories
                                    </Link>
                                </Button>
                            </div>
                            {[...have, ...cards].map((account) => (
                                <p
                                    key={account.id}
                                    className="flex justify-between gap-3 py-2"
                                >
                                    <span className="min-w-0 truncate">
                                        {account.name}
                                    </span>
                                    <span className="tabular-nums">
                                        {holding(account)}
                                    </span>
                                </p>
                            ))}
                            <p className="mt-1 flex justify-between gap-3 border-t pt-3 font-medium">
                                <span>You have now</span>
                                <span className="tabular-nums">
                                    {rupees(total(have))}
                                </span>
                            </p>
                            {owed > 0 && (
                                <p className="flex justify-between gap-3 pt-1 text-sm text-muted-foreground">
                                    <span>After paying the cards</span>
                                    <span className="tabular-nums">
                                        {rupees(total(have) - owed)}
                                    </span>
                                </p>
                            )}
                        </section>
                    </div>

                    <section className="rounded-3xl p-5 glass md:px-6">
                        <div className="flex min-h-9 items-center justify-between gap-3">
                            <h2 className="font-display text-lg">
                                {picked ? formatDay(picked) : 'Every entry'}
                            </h2>
                            {picked && (
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => setDay(null)}
                                >
                                    Show the whole month
                                </Button>
                            )}
                        </div>
                        {listed.length === 0 && (
                            <div className="pt-2 pb-1">
                                <p className="mb-4 text-muted-foreground">
                                    {picked
                                        ? 'Nothing recorded on this day.'
                                        : month > thisMonth
                                          ? 'This month has not started. You can already set its budget.'
                                          : 'Nothing recorded yet. Add what you spent today, it takes a few seconds.'}
                                </p>
                                {!picked && month <= thisMonth && (
                                    <Button onClick={() => add('expense')}>
                                        Add an expense
                                    </Button>
                                )}
                            </div>
                        )}
                        {days.map((date) => {
                            const items = listed.filter(
                                (entry) => entry.happened_on === date,
                            );
                            const spent = items
                                .filter((entry) => entry.kind === 'expense')
                                .reduce((sum, entry) => sum + entry.amount, 0);

                            return (
                                <div key={date} className="mt-4 first:mt-2">
                                    {!picked && (
                                        <h3 className="flex justify-between gap-3 border-b pb-1.5 text-sm text-muted-foreground">
                                            <span>{dueLabel(date, today)}</span>
                                            {spent > 0 && (
                                                <span className="tabular-nums">
                                                    {rupees(spent)} spent
                                                </span>
                                            )}
                                        </h3>
                                    )}
                                    {items.map((entry) => (
                                        <EntryRow
                                            key={entry.id}
                                            entry={entry}
                                            onOpen={() => setEditing(entry)}
                                        />
                                    ))}
                                </div>
                            );
                        })}
                    </section>
                </div>
            </div>

            {budgeting && (
                <BudgetDialog
                    month={month}
                    categories={categories}
                    limits={limits}
                    onClose={() => setBudgeting(false)}
                />
            )}
            {editing && (
                <Sheet
                    title={
                        {
                            expense: 'Edit expense',
                            income: 'Edit income',
                            transfer: 'Edit move',
                        }[editing.kind]
                    }
                    onClose={() => setEditing(null)}
                >
                    <EntryForm
                        kind={editing.kind}
                        entry={editing}
                        onDone={() => setEditing(null)}
                    />
                </Sheet>
            )}
        </>
    );
}
