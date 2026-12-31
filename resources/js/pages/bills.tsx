import { Head } from '@inertiajs/react';
import { useState } from 'react';
import DueList from '@/components/due-list';
import MoneyHeader from '@/components/money-header';
import PayForm from '@/components/pay-form';
import RepeatingForm, { EVERY } from '@/components/repeating-form';
import Rupee from '@/components/rupee';
import Sheet from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addDays, formatDay } from '@/lib/dates';
import { finishLoan, monthsText, toPaise } from '@/lib/loan';
import { rupees } from '@/lib/money';
import type { Due, LoanState, Repeating } from '@/types';

type Props = {
    month: string;
    today: string;
    dues: Due[];
    late: Due[];
    repeating: Repeating[];
};

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** A worked-out loan is an estimate, so paise would only pretend to be exact. */
const whole = (paise: number) => Math.round(paise / 100) * 100;
const left = (dues: Due[], kind: Due['kind']) =>
    dues
        .filter(
            (due) =>
                due.kind === kind &&
                ['due', 'part', 'late'].includes(due.state),
        )
        .reduce((sum, due) => sum + due.amount - due.paid, 0);

/** Every due date is a lamp on its day, lit once it is settled. */
function Calendar({
    month,
    today,
    dues,
    picked,
    onPick,
}: {
    month: string;
    today: string;
    dues: Due[];
    picked: string | null;
    onPick: (day: string | null) => void;
}) {
    const first = `${month}-01`;
    const blank = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
    const days: string[] = [];

    for (let day = first; day.startsWith(month); day = addDays(day, 1)) {
        days.push(day);
    }

    return (
        <div className="grid grid-cols-7 gap-1 text-center">
            {WEEK.map((name) => (
                <span
                    key={name}
                    aria-hidden
                    className="pb-1 text-xs text-muted-foreground"
                >
                    {name}
                </span>
            ))}
            {days.map((day, i) => {
                const own = dues.filter((due) => due.due_on === day);

                return (
                    <button
                        key={day}
                        type="button"
                        disabled={!own.length}
                        aria-pressed={picked === day}
                        aria-label={`${formatDay(day)}: ${own.length ? own.map((due) => due.name).join(', ') : 'nothing due'}`}
                        onClick={() => onPick(picked === day ? null : day)}
                        style={i === 0 ? { gridColumnStart: blank + 1 } : {}}
                        className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl focus-ring enabled:hover:bg-accent aria-pressed:bg-accent ${day === today ? 'ring-2 ring-primary' : ''}`}
                    >
                        <span
                            className={`text-sm tabular-nums ${own.length ? 'font-semibold' : 'text-muted-foreground'}`}
                        >
                            {Number(day.slice(8))}
                        </span>
                        <span className="flex h-2 gap-0.5" aria-hidden>
                            {own.slice(0, 4).map((due) => (
                                <span
                                    key={due.id}
                                    className={`size-2 rounded-full border-[1.5px] ${due.state === 'paid' ? 'border-primary bg-primary' : due.state === 'late' ? 'border-late' : 'border-check'}`}
                                />
                            ))}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

/** The last twelve due dates, lit when settled. */
function History({ dues }: { dues: Due[] }) {
    if (!dues.length) {
        return null;
    }

    const words = {
        paid: 'paid',
        part: 'part paid',
        late: 'not paid',
        due: 'due',
        skipped: 'skipped',
    };

    return (
        <ol className="mt-3 flex flex-wrap gap-x-2 gap-y-1.5">
            {dues.map((due) => (
                <li
                    key={due.due_on}
                    className="grid w-8 justify-items-center gap-1 text-xs text-muted-foreground"
                    title={`${formatDay(due.due_on)}: ${words[due.state]}`}
                >
                    <span
                        className={`grid size-4 rounded-full border-2 ${due.state === 'paid' ? 'border-primary bg-primary' : due.state === 'part' ? 'border-primary bg-linear-to-t from-primary from-50% to-transparent to-50%' : due.state === 'late' ? 'border-late' : due.state === 'skipped' ? 'border-dashed border-check' : 'border-check'}`}
                    />
                    <span aria-hidden>
                        {formatDay(due.due_on, { month: 'short' })}
                    </span>
                    <span className="sr-only">
                        {formatDay(due.due_on)}: {words[due.state]}
                    </span>
                </li>
            ))}
        </ol>
    );
}

function ExtraPayment({
    item,
    loan,
    onPay,
}: {
    item: Repeating;
    loan: LoanState;
    onPay: (amount: string) => void;
}) {
    const [text, setText] = useState('');
    const extra = toPaise(text);
    const before = finishLoan(loan.balance, loan.rate, loan.emi);
    const after = finishLoan(
        Math.max(0, loan.balance - extra),
        loan.rate,
        loan.emi,
    );
    const sooner = before && after ? before.months - after.months : 0;

    return (
        <div className="mt-4 border-t pt-4">
            <label htmlFor={`extra-${item.id}`} className="font-medium">
                What if you paid extra?
            </label>
            <div className="mt-2 flex gap-2">
                <Input
                    id={`extra-${item.id}`}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="50000"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                />
                <Button
                    variant="secondary"
                    disabled={!extra || extra > loan.balance}
                    onClick={() => onPay(text)}
                >
                    I paid this
                </Button>
            </div>
            <p role="status" className="mt-2 text-sm text-muted-foreground">
                {extra > loan.balance
                    ? `Only ${rupees(loan.balance)} is left on this loan.`
                    : extra && before && after
                      ? `Saves about ${rupees(Math.round((before.interest - after.interest) / 100) * 100)} in interest${sooner > 0 ? ` and ends ${monthsText(sooner)} sooner` : ''}.`
                      : 'Type an amount to see what it saves. Your bank may charge a fee for paying early.'}
            </p>
        </div>
    );
}

function LoanCard({
    item,
    loan,
    onChange,
    onPay,
}: {
    item: Repeating;
    loan: LoanState;
    onChange: () => void;
    onPay: (amount: string) => void;
}) {
    const done = 1 - loan.balance / loan.principal;

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 font-display text-xl break-words">
                    {item.name}
                </h2>
                <Button size="sm" variant="secondary" onClick={onChange}>
                    Change
                </Button>
            </div>
            <p className="mt-2 font-display text-4xl">
                <Rupee paise={whole(loan.balance)} />
            </p>
            <p>
                {loan.balance === 0
                    ? 'This loan is cleared.'
                    : `left to pay${loan.monthsLeft && loan.endsOn ? `, ${monthsText(loan.monthsLeft)} until ${formatDay(loan.endsOn, { month: 'long', year: 'numeric' })}` : ''}`}
            </p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-track">
                <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.max(0, done) * 100}%` }}
                />
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
                {rupees(whole(Math.max(0, loan.principal - loan.balance)))}{' '}
                cleared of {rupees(loan.principal)} since you added it, at{' '}
                {loan.rate / 100}% a year
            </p>
            {loan.balance > 0 && (
                <>
                    <dl className="mt-4 grid gap-1">
                        {[
                            ['EMI', loan.emi],
                            ['of the next one, interest', loan.nextInterest],
                            ['of the next one, loan', loan.nextPrincipal],
                            ['Interest still to come', loan.interestLeft],
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                className="flex justify-between gap-3"
                            >
                                <dt className="text-muted-foreground first-letter:uppercase">
                                    {label}
                                </dt>
                                <dd className="tabular-nums">
                                    {rupees(whole(value as number))}
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <ExtraPayment
                        key={loan.balance}
                        item={item}
                        loan={loan}
                        onPay={onPay}
                    />
                </>
            )}
        </section>
    );
}

export default function Bills({ month, today, dues, late, repeating }: Props) {
    const [editing, setEditing] = useState<Repeating | 'new' | null>(null);
    const [extra, setExtra] = useState<{
        item: Repeating;
        amount: string;
    } | null>(null);
    const [day, setDay] = useState<string | null>(null);
    const picked = day?.startsWith(month) ? day : null;
    const name = formatDay(`${month}-01`, { month: 'long' });
    const pay = left([...late, ...dues], 'expense');
    const receive = left([...late, ...dues], 'income');
    const active = repeating.filter((item) => !item.stopped);
    const rents = active.filter((item) => item.type === 'rent');
    const loans = active.filter((item) => item.loan);
    const others = active.filter((item) =>
        ['card', 'bill', 'income'].includes(item.type),
    );
    const stopped = repeating.filter((item) => item.stopped);

    return (
        <>
            <Head title={`Bills, ${name}`} />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <MoneyHeader month={month} today={today} view="bills" />

                {repeating.length === 0 ? (
                    <section className="max-w-2xl rounded-3xl p-5 glass md:p-8">
                        <h2 className="font-display text-2xl">
                            Rent, EMIs and bills
                        </h2>
                        <p className="mt-2 max-w-[60ch]">
                            Add what comes round again: rent you receive, loan
                            EMIs, credit cards, internet, insurance, salary. You
                            see what is due and mark it paid with one tap.
                        </p>
                        <p className="mt-2 text-muted-foreground">
                            Only you see this page.
                        </p>
                        <Button
                            className="mt-5"
                            onClick={() => setEditing('new')}
                        >
                            Add the first one
                        </Button>
                    </section>
                ) : (
                    <>
                        <section className="grid gap-x-10 gap-y-6 rounded-3xl p-5 glass md:p-6 lg:grid-cols-[1fr_1.15fr]">
                            <div>
                                <p className="font-display text-5xl leading-none">
                                    <Rupee paise={pay} />
                                </p>
                                <p className="mt-2 text-lg">
                                    {pay
                                        ? `still to pay in ${name}`
                                        : `Nothing left to pay in ${name}`}
                                </p>
                                {receive > 0 && (
                                    <p className="text-muted-foreground">
                                        {rupees(receive)} still to receive
                                    </p>
                                )}
                                {late.length > 0 && (
                                    <p className="mt-2 text-late">
                                        Includes {late.length} from earlier
                                        months
                                    </p>
                                )}
                                <Button
                                    className="mt-5"
                                    onClick={() => setEditing('new')}
                                >
                                    Add rent, EMI or bill
                                </Button>
                            </div>
                            <Calendar
                                month={month}
                                today={today}
                                dues={dues}
                                picked={picked}
                                onPick={setDay}
                            />
                        </section>

                        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                            <div className="grid min-w-0 grid-cols-1 gap-4">
                                {late.length > 0 && !picked && (
                                    <section className="rounded-3xl p-5 glass md:px-6">
                                        <h2 className="mb-1 font-display text-lg">
                                            From earlier months
                                        </h2>
                                        <DueList dues={late} today={today} />
                                    </section>
                                )}
                                <section className="rounded-3xl p-5 glass md:px-6">
                                    <div className="mb-1 flex min-h-9 items-center justify-between gap-3">
                                        <h2 className="font-display text-lg">
                                            {picked ? formatDay(picked) : name}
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
                                    {dues.length === 0 && (
                                        <p className="text-muted-foreground">
                                            Nothing is due in {name}.
                                        </p>
                                    )}
                                    <DueList
                                        dues={
                                            picked
                                                ? dues.filter(
                                                      (due) =>
                                                          due.due_on === picked,
                                                  )
                                                : dues
                                        }
                                        today={today}
                                    />
                                </section>
                                {others.length > 0 && (
                                    <section className="rounded-3xl p-5 glass md:px-6">
                                        <h2 className="mb-1 font-display text-lg">
                                            What comes round again
                                        </h2>
                                        {others.map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => setEditing(item)}
                                                className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left focus-ring hover:bg-accent/60"
                                            >
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate">
                                                        {item.name}
                                                    </span>
                                                    <span className="block text-sm text-muted-foreground">
                                                        {EVERY[item.every]}
                                                        {item.type === 'card' &&
                                                            ', owed now'}
                                                        {item.shared &&
                                                            ', shared'}
                                                    </span>
                                                </span>
                                                <span className="font-medium tabular-nums">
                                                    {item.type === 'income' &&
                                                        '+'}
                                                    {rupees(item.amount)}
                                                </span>
                                            </button>
                                        ))}
                                    </section>
                                )}
                            </div>

                            <div className="grid min-w-0 grid-cols-1 gap-4">
                                {loans.map(
                                    (item) =>
                                        item.loan && (
                                            <LoanCard
                                                key={item.id}
                                                item={item}
                                                loan={item.loan}
                                                onChange={() =>
                                                    setEditing(item)
                                                }
                                                onPay={(amount) =>
                                                    setExtra({ item, amount })
                                                }
                                            />
                                        ),
                                )}
                                {rents.map((item) => (
                                    <section
                                        key={item.id}
                                        className="rounded-3xl p-5 glass md:px-6"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <h2 className="min-w-0 font-display text-xl break-words">
                                                {item.name}
                                            </h2>
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => setEditing(item)}
                                            >
                                                Change
                                            </Button>
                                        </div>
                                        <p>
                                            {rupees(item.amount)} a month
                                            {item.person &&
                                                ` from ${item.person}`}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {rupees(item.thisYear)} received in{' '}
                                            {today.slice(0, 4)}
                                            {item.deposit
                                                ? `, ${rupees(item.deposit)} deposit held`
                                                : ''}
                                        </p>
                                        <History dues={item.history} />
                                    </section>
                                ))}
                                {stopped.length > 0 && (
                                    <p className="px-2 text-sm text-muted-foreground">
                                        Stopped:{' '}
                                        {stopped
                                            .map((item) => item.name)
                                            .join(', ')}
                                    </p>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>

            {editing && (
                <Sheet
                    title={
                        editing === 'new'
                            ? 'What comes round again?'
                            : `Change ${editing.name}`
                    }
                    onClose={() => setEditing(null)}
                >
                    <RepeatingForm
                        item={editing === 'new' ? undefined : editing}
                        onDone={() => setEditing(null)}
                    />
                </Sheet>
            )}
            {extra && (
                <Sheet
                    title={`Extra payment, ${extra.item.name}`}
                    onClose={() => setExtra(null)}
                >
                    <PayForm
                        extra={{
                            id: extra.item.id,
                            account_id: extra.item.account_id,
                            amount: extra.amount,
                        }}
                        onDone={() => setExtra(null)}
                    />
                </Sheet>
            )}
        </>
    );
}
