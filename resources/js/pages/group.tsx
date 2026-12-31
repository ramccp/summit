import { Form, Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import CapBoard, { personColor } from '@/components/cap-board';
import CategoryIcon from '@/components/category-icon';
import DotDays from '@/components/dot-days';
import EntryForm from '@/components/entry-form';
import InputError from '@/components/input-error';
import InviteLink from '@/components/invite-link';
import MoneyHeader from '@/components/money-header';
import { useQuickAdd } from '@/components/quick-add';
import Rupee from '@/components/rupee';
import Sheet from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dueLabel, formatDay } from '@/lib/dates';
import { rupees, typed } from '@/lib/money';
import { cap as saveCap, depart, invite, revoke } from '@/routes/group';
import type { Entry, GroupEntry, GroupPerson, GroupTotals } from '@/types';

type Props = {
    month: string;
    today: string;
    group: { name: string; owner_id: number; most: number };
    totals: GroupTotals;
    people: GroupPerson[];
    entries: GroupEntry[];
    own: Record<number, Entry>;
    invites: { id: number; label: string; expires_at: string }[];
};

const Dot = ({ color }: { color: number | null }) => (
    <span
        aria-hidden
        className="size-3 shrink-0 rounded-full"
        style={{ background: personColor(color) }}
    />
);

function CapDialog({
    month,
    cap,
    onClose,
}: {
    month: string;
    cap: number;
    onClose: () => void;
}) {
    const form = useForm({ amount: cap ? typed(cap) : '' });

    return (
        <Sheet title="Monthly cap" onClose={onClose}>
            <form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put(saveCap.url(month), {
                        preserveScroll: true,
                        preserveState: true,
                        onSuccess: onClose,
                    });
                }}
            >
                <div className="grid gap-2">
                    <Label htmlFor="cap">
                        The most to spend together from{' '}
                        {formatDay(`${month}-01`, { month: 'long' })}
                    </Label>
                    <Input
                        id="cap"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="30000"
                        value={form.data.amount}
                        onChange={(e) => form.setData('amount', e.target.value)}
                    />
                    <InputError message={form.errors.amount} />
                    <p className="text-sm text-muted-foreground">
                        It carries on to later months until someone changes it.
                        Earlier months stay as they were.
                    </p>
                </div>
                <Button size="lg" disabled={form.processing}>
                    Save cap
                </Button>
            </form>
        </Sheet>
    );
}

/** Each category as one bar, split by who spent it. */
function Categories({ entries, people }: Pick<Props, 'entries' | 'people'>) {
    // Categories belong to each person, so the same name counts as the same thing.
    const rows = new Map<
        string,
        { name: string; icon: string; total: number; by: Map<number, number> }
    >();
    entries.forEach((entry) => {
        const key = entry.category.toLowerCase();
        const row = rows.get(key) ?? {
            name: entry.category,
            icon: entry.icon,
            total: 0,
            by: new Map<number, number>(),
        };
        row.total += entry.amount;
        row.by.set(
            entry.user_id,
            (row.by.get(entry.user_id) ?? 0) + entry.amount,
        );
        rows.set(key, row);
    });
    const sorted = [...rows.values()].sort((a, b) => b.total - a.total);
    const most = sorted[0]?.total ?? 1;

    return sorted.map((row) => (
        <div
            key={row.name}
            className="grid grid-cols-[auto_1fr] items-center gap-x-3 py-2"
        >
            <CategoryIcon name={row.icon} />
            <span className="flex justify-between gap-3">
                <span className="min-w-0 truncate">{row.name}</span>
                <span className="font-medium tabular-nums">
                    {rupees(row.total)}
                </span>
            </span>
            <span
                className="col-start-2 mt-1.5 flex h-2.5 gap-0.5"
                style={{ width: `${Math.max(3, (row.total / most) * 100)}%` }}
            >
                {people
                    .filter((person) => row.by.get(person.id))
                    .map((person) => (
                        <span
                            key={person.id}
                            title={`${person.name}: ${rupees(row.by.get(person.id) ?? 0)}`}
                            className="min-w-1 first:rounded-l-full last:rounded-r-full"
                            style={{
                                flex: row.by.get(person.id),
                                background: personColor(person.color),
                            }}
                        />
                    ))}
            </span>
        </div>
    ));
}

function Members({
    group,
    people,
    invites,
}: Pick<Props, 'group' | 'people' | 'invites'>) {
    const me = usePage().props.auth.user.id;
    const [sure, setSure] = useState<number | null>(null);
    const members = people.filter((person) => person.member);
    const runs = group.owner_id === me;

    return (
        <section className="rounded-3xl p-5 glass md:px-6">
            <h2 className="mb-1 font-display text-lg">
                People in {group.name}
            </h2>
            {members.map((person) => (
                <div
                    key={person.id}
                    className="flex min-h-11 items-center gap-2.5"
                >
                    <Dot color={person.color} />
                    <span className="min-w-0 flex-1 truncate">
                        {person.name}
                        {person.id === me && ' (you)'}
                    </span>
                    {(runs || person.id === me) && (
                        <Button
                            size="sm"
                            variant={
                                sure === person.id ? 'destructive' : 'ghost'
                            }
                            aria-label={
                                sure === person.id
                                    ? undefined
                                    : person.id === me
                                      ? 'Leave the group'
                                      : `Remove ${person.name}`
                            }
                            onClick={() =>
                                sure === person.id
                                    ? router.delete(depart.url(person.id))
                                    : setSure(person.id)
                            }
                        >
                            {sure === person.id
                                ? person.id === me
                                    ? 'Yes, leave'
                                    : 'Yes, remove'
                                : person.id === me
                                  ? 'Leave'
                                  : 'Remove'}
                        </Button>
                    )}
                </div>
            ))}
            {sure !== null && (
                <p className="text-sm text-muted-foreground">
                    {members.length === 1
                        ? 'You are the last one here, so this closes the group. Your own entries stay.'
                        : 'What they shared so far stays in the group’s totals.'}
                </p>
            )}

            {runs && members.length < group.most && (
                <Form
                    {...invite.form()}
                    resetOnSuccess
                    options={{ preserveScroll: true }}
                    className="mt-4 border-t pt-4"
                >
                    {({ errors, processing }) => (
                        <div className="grid gap-2">
                            <Label htmlFor="invite-label">
                                Invite someone. Who is it for?
                            </Label>
                            <div className="flex gap-2">
                                <Input
                                    id="invite-label"
                                    name="label"
                                    required
                                    maxLength={80}
                                    placeholder="Mom"
                                />
                                <Button disabled={processing}>Make link</Button>
                            </div>
                            <InputError message={errors.label} />
                            <p className="text-sm text-muted-foreground">
                                The link works once, for 7 days, whether or not
                                they already have an account.
                            </p>
                        </div>
                    )}
                </Form>
            )}
            <div className="mt-3 empty:hidden">
                <InviteLink />
            </div>
            {invites.map((item) => (
                <div key={item.id} className="flex items-center gap-3 py-1">
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                        {item.label} has not joined yet
                    </span>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                            router.delete(revoke.url(item.id), {
                                preserveScroll: true,
                            })
                        }
                    >
                        Cancel invite
                    </Button>
                </div>
            ))}
        </section>
    );
}

export default function GroupPage({
    month,
    today,
    group,
    totals,
    people,
    entries,
    own,
    invites,
}: Props) {
    const add = useQuickAdd();
    const [capping, setCapping] = useState(false);
    const [editing, setEditing] = useState<Entry | null>(null);
    const [day, setDay] = useState<string | null>(null);
    const picked = day?.startsWith(month) ? day : null;
    const listed = picked
        ? entries.filter((entry) => entry.happened_on === picked)
        : entries;
    const name = formatDay(`${month}-01`, { month: 'long' });
    const person = (id: number) => people.find((p) => p.id === id);
    const over = totals.cap > 0 && totals.left < 0;

    return (
        <>
            <Head title={`${group.name}, ${name}`} />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <MoneyHeader month={month} today={today} view="group" />

                <section className="rounded-3xl p-5 glass md:p-6">
                    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[1fr_1.15fr] lg:items-center">
                        <div>
                            {totals.cap > 0 ? (
                                <>
                                    <p
                                        className={`font-display text-5xl leading-none md:text-6xl ${over ? 'text-late' : ''}`}
                                    >
                                        <Rupee paise={Math.abs(totals.left)} />
                                    </p>
                                    <p className="mt-2 text-lg">
                                        {over ? 'over' : 'left of'} the{' '}
                                        {rupees(totals.cap)} cap for {name}
                                    </p>
                                    <p className="text-muted-foreground">
                                        {rupees(totals.spent)} spent together.
                                        {totals.perDay !== null &&
                                            totals.perDay > 0 &&
                                            (totals.daysLeft === 1
                                                ? ' This is the last day of the month.'
                                                : ` About ${rupees(totals.perDay)} a day for ${totals.daysLeft} days.`)}
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className="font-display text-5xl leading-none">
                                        <Rupee paise={totals.spent} />
                                    </p>
                                    <p className="mt-2 text-lg">
                                        spent together in {name}
                                    </p>
                                    <p className="text-muted-foreground">
                                        Set a cap to see what is left.
                                    </p>
                                </>
                            )}
                            <div className="mt-5 flex flex-wrap gap-2">
                                {month <= today.slice(0, 7) && (
                                    <Button
                                        onClick={() =>
                                            add('expense', { shared: true })
                                        }
                                    >
                                        Add shared expense
                                    </Button>
                                )}
                                <Button
                                    variant="secondary"
                                    onClick={() => setCapping(true)}
                                >
                                    {totals.cap ? 'Change cap' : 'Set the cap'}
                                </Button>
                            </div>
                        </div>
                        <div>
                            <CapBoard
                                people={people}
                                cap={totals.cap}
                                spent={totals.spent}
                            />
                            <ul className="mt-4 grid gap-1">
                                {people.map((p) => (
                                    <li
                                        key={p.id}
                                        className="flex items-center gap-2.5"
                                    >
                                        <Dot color={p.color} />
                                        <span className="min-w-0 flex-1 truncate">
                                            {p.name}
                                            {!p.member && ' (left)'}
                                        </span>
                                        <span className="font-medium tabular-nums">
                                            {rupees(p.spent)}
                                        </span>
                                        <span className="w-11 text-right text-sm text-muted-foreground tabular-nums">
                                            {totals.spent
                                                ? Math.round(
                                                      (p.spent / totals.spent) *
                                                          100,
                                                  )
                                                : 0}
                                            %
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </section>

                <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                    <div className="grid min-w-0 grid-cols-1 gap-4">
                        <section className="rounded-3xl p-5 glass md:px-6">
                            <h2 className="mb-1 font-display text-lg">
                                What it went on
                            </h2>
                            {entries.length ? (
                                <Categories entries={entries} people={people} />
                            ) : (
                                <p className="py-1 text-muted-foreground">
                                    Shared expenses show up here by category.
                                </p>
                            )}
                        </section>
                        <section className="rounded-3xl p-5 glass md:px-6">
                            <h2 className="mb-1 font-display text-lg">
                                Day by day
                            </h2>
                            <DotDays
                                month={month}
                                today={today}
                                entries={entries}
                                picked={picked}
                                onPick={setDay}
                            />
                        </section>
                        <Members
                            group={group}
                            people={people}
                            invites={invites}
                        />
                    </div>

                    <section className="rounded-3xl p-5 glass md:px-6">
                        <div className="flex min-h-9 items-center justify-between gap-3">
                            <h2 className="font-display text-lg">
                                {picked ? formatDay(picked) : 'Who spent what'}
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
                            <p className="py-1 text-muted-foreground">
                                {picked
                                    ? 'Nothing shared on this day.'
                                    : 'Nothing shared yet this month.'}
                            </p>
                        )}
                        {listed.map((entry) => {
                            const mine = own[entry.id];
                            const row = (
                                <>
                                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
                                        <CategoryIcon
                                            name={entry.icon}
                                            className="size-4.5"
                                        />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">
                                            {entry.note || entry.category}
                                        </span>
                                        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                            <Dot
                                                color={
                                                    person(entry.user_id)
                                                        ?.color ?? null
                                                }
                                            />
                                            <span className="truncate">
                                                {person(entry.user_id)?.name},{' '}
                                                {dueLabel(
                                                    entry.happened_on,
                                                    today,
                                                )}
                                            </span>
                                        </span>
                                    </span>
                                    <span className="shrink-0 font-medium tabular-nums">
                                        {rupees(entry.amount)}
                                    </span>
                                </>
                            );

                            // Only your own entries can be opened and changed.
                            return mine ? (
                                <button
                                    key={entry.id}
                                    type="button"
                                    onClick={() => setEditing(mine)}
                                    className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left focus-ring hover:bg-accent/60"
                                >
                                    {row}
                                </button>
                            ) : (
                                <div
                                    key={entry.id}
                                    className="flex items-center gap-3 py-2"
                                >
                                    {row}
                                </div>
                            );
                        })}
                    </section>
                </div>
            </div>

            {capping && (
                <CapDialog
                    month={month}
                    cap={totals.cap}
                    onClose={() => setCapping(false)}
                />
            )}
            {editing && (
                <Sheet title="Edit expense" onClose={() => setEditing(null)}>
                    <EntryForm
                        kind="expense"
                        entry={editing}
                        onDone={() => setEditing(null)}
                    />
                </Sheet>
            )}
        </>
    );
}
