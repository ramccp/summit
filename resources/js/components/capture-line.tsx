import { router, usePage } from '@inertiajs/react';
import { CornerDownLeft } from 'lucide-react';
import { useState } from 'react';
import { useQuickAdd } from '@/components/quick-add';
import { capture, task } from '@/lib/capture';
import { dueLabel } from '@/lib/dates';
import { store as storeEntry } from '@/routes/entries';
import { store as storeTask } from '@/routes/tasks';
import type { QuickMoney } from '@/types';

/** One line for anything: "250 dosa" is an expense, "call the plumber" is a task. */
export default function CaptureLine({
    day,
    remembered,
}: {
    day: string;
    remembered: Record<string, number>;
}) {
    const money = usePage().props.money as QuickMoney;
    const add = useQuickAdd();
    const [line, setLine] = useState('');
    const [asTask, setAsTask] = useState(false);
    const [shared, setShared] = useState(false);
    const [busy, setBusy] = useState(false);
    const account =
        money.accounts.find((a) => a.id === money.lastAccount && !a.archived) ??
        money.accounts.find((a) => !a.archived);
    const read =
        asTask && line.trim()
            ? task(line, day, money.today)
            : capture(line, money.categories, remembered, day, money.today);

    const clear = () => {
        setLine('');
        setAsTask(false);
        setShared(false);
    };
    const options = {
        preserveScroll: true,
        preserveState: true,
        onStart: () => setBusy(true),
        onFinish: () => setBusy(false),
        onSuccess: clear,
    };
    const change = () => {
        if (read && read.kind !== 'task') {
            add(read.kind, {
                amount: read.amount,
                note: read.note,
                happened_on: read.day,
                category_id: read.category?.id ?? null,
                shared,
            });
            clear();
        }
    };
    const save = (event: React.FormEvent) => {
        event.preventDefault();

        if (!read || busy) {
            return;
        }

        if (read.kind === 'task') {
            router.post(
                storeTask.url(),
                { title: read.title, due_on: read.day },
                options,
            );
        } else if (read.category && account) {
            router.post(
                storeEntry.url(),
                {
                    kind: read.kind,
                    amount: read.amount,
                    note: read.note,
                    happened_on: read.day,
                    category_id: read.category.id,
                    account_id: account.id,
                    shared: shared && read.kind === 'expense',
                },
                { ...options, onError: change },
            );
        } else {
            change();
        }
    };
    const link =
        'rounded underline underline-offset-4 focus-ring whitespace-nowrap';

    return (
        <form onSubmit={save} className="w-full max-w-md">
            <div className="flex items-center rounded-2xl p-1.5 pl-4 glass focus-within:outline-3 focus-within:outline-ring">
                <input
                    value={line}
                    maxLength={200}
                    autoComplete="off"
                    enterKeyHint="done"
                    aria-label="Type an expense or a task"
                    aria-describedby="capture-read"
                    placeholder="250 dosa, or call the plumber"
                    onChange={(event) => {
                        setLine(event.target.value);

                        if (!event.target.value) {
                            clear();
                        }
                    }}
                    className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
                />
                <button
                    disabled={!read || busy}
                    aria-label="Save this line"
                    className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground focus-ring disabled:opacity-40"
                >
                    <CornerDownLeft className="size-5" />
                </button>
            </div>
            <div
                id="capture-read"
                aria-live="polite"
                className={
                    read
                        ? 'mt-2 inline-flex flex-wrap gap-x-3 gap-y-1 rounded-xl px-3 py-2 text-sm glass'
                        : ''
                }
            >
                {read?.kind === 'task' && (
                    <span>
                        Task for{' '}
                        {dueLabel(read.day, money.today).replace(/^To/, 'to')}
                    </span>
                )}
                {read && read.kind !== 'task' && (
                    <>
                        <span>
                            ₹{read.amount}{' '}
                            {read.kind === 'income' ? 'received' : 'spent'},{' '}
                            {read.category
                                ? `${read.category.name}, ${account?.name}`
                                : 'pick a category next'}
                            {read.day !== money.today &&
                                `, ${dueLabel(read.day, money.today)}`}
                        </span>
                        {read.kind === 'expense' && money.group && (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded has-focus-visible:outline-3 has-focus-visible:outline-ring">
                                <input
                                    type="checkbox"
                                    checked={shared}
                                    onChange={(event) =>
                                        setShared(event.target.checked)
                                    }
                                    className="size-4 accent-primary outline-none"
                                />
                                Share with {money.group.name}
                            </label>
                        )}
                        {read.category && (
                            <button
                                type="button"
                                onClick={change}
                                className={link}
                            >
                                Change
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setAsTask(true)}
                            className={link}
                        >
                            It’s a task
                        </button>
                    </>
                )}
            </div>
        </form>
    );
}
