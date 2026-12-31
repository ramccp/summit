import { router, useForm, usePage } from '@inertiajs/react';
import { Paperclip, X } from 'lucide-react';
import { useState } from 'react';
import CategoryIcon from '@/components/category-icon';
import Choice from '@/components/choice';
import InputError from '@/components/input-error';
import type { Draft } from '@/components/quick-add';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { typed } from '@/lib/money';
import { shrinkPhoto } from '@/lib/shrink-photo';
import { bill, destroy, store, update } from '@/routes/entries';
import type { Account, Entry, EntryKind, QuickMoney } from '@/types';

/** Two rows of tiles; the most used categories are already first. */
const SHORT_LIST = 8;

const accountLabel: Record<EntryKind, string> = {
    expense: 'Paid from',
    income: 'Received in',
    transfer: 'From',
};

function Accounts({
    label,
    accounts,
    value,
    onPick,
}: {
    label: string;
    accounts: Account[];
    value: number | null;
    onPick: (id: number) => void;
}) {
    return (
        <div role="group" aria-label={label} className="grid gap-1.5">
            <span className="text-sm text-muted-foreground">{label}</span>
            <div className="flex flex-wrap gap-2">
                {accounts.map((account) => (
                    <Choice
                        key={account.id}
                        picked={value === account.id}
                        onPick={() => onPick(account.id)}
                    >
                        {account.name}
                    </Choice>
                ))}
            </div>
        </div>
    );
}

export default function EntryForm({
    kind,
    entry,
    draft,
    day,
    onDone,
}: {
    kind: EntryKind;
    entry?: Entry;
    draft?: Draft;
    day?: string;
    onDone: () => void;
}) {
    const money = usePage().props.money as QuickMoney;
    // Removed ones stay pickable only on the entry that already uses them.
    const accounts = money.accounts.filter(
        (a) =>
            !a.archived ||
            a.id === entry?.account_id ||
            a.id === entry?.to_account_id,
    );
    const categories = money.categories.filter(
        (c) =>
            c.kind === (kind === 'income' ? 'income' : 'expense') &&
            (!c.archived || c.id === entry?.category_id),
    );
    const usual =
        accounts.find((a) => a.id === money.lastAccount) ?? accounts[0];

    const form = useForm({
        kind,
        amount: entry ? typed(entry.amount) : (draft?.amount ?? ''),
        happened_on:
            entry?.happened_on ?? draft?.happened_on ?? day ?? money.today,
        account_id: entry?.account_id ?? usual?.id ?? null,
        to_account_id: entry?.to_account_id ?? null,
        // A drafted category only fits the kind it was drafted for.
        category_id:
            entry?.category_id ??
            categories.find((c) => c.id === draft?.category_id)?.id ??
            null,
        note: entry?.note ?? draft?.note ?? '',
        bill: null as File | null,
        remove_bill: false,
        shared: entry?.shared ?? draft?.shared ?? false,
    });
    const { data, setData, errors } = form;
    const pickedAt = categories.findIndex((c) => c.id === data.category_id);
    const [all, setAll] = useState(pickedAt >= SHORT_LIST);
    const [sure, setSure] = useState(false);
    const shown =
        all || categories.length <= SHORT_LIST
            ? categories
            : categories.slice(0, SHORT_LIST - 1);
    const hasBill = data.bill || (entry?.bill && !data.remove_bill);

    const save = (event: React.FormEvent) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            preserveState: true,
            forceFormData: true,
            onSuccess: onDone,
        };

        if (entry) {
            // Files only travel by POST, so say which method is meant.
            form.transform((fields) => ({ ...fields, _method: 'patch' }));
            form.post(update.url(entry.id), options);
        } else {
            form.post(store.url(), options);
        }
    };

    return (
        <form onSubmit={save} className="grid gap-4">
            <div>
                <label className="flex items-center gap-2 border-b-2 border-input pb-1 focus-within:border-primary">
                    <span className="text-3xl text-muted-foreground">₹</span>
                    <input
                        autoFocus={!entry}
                        inputMode="decimal"
                        autoComplete="off"
                        aria-label="Amount in rupees"
                        placeholder="0"
                        maxLength={16}
                        value={data.amount}
                        onChange={(e) => setData('amount', e.target.value)}
                        className="w-full min-w-0 bg-transparent font-display text-4xl outline-none placeholder:text-muted-foreground/50"
                    />
                </label>
                <InputError message={errors.amount} className="mt-1" />
            </div>

            {kind !== 'transfer' && (
                <div role="group" aria-label="Category">
                    <div className="grid grid-cols-4 gap-2">
                        {shown.map((category) => (
                            <Choice
                                key={category.id}
                                picked={data.category_id === category.id}
                                onPick={() =>
                                    setData('category_id', category.id)
                                }
                                className="grid h-16 content-center justify-items-center gap-1 px-1 text-xs"
                            >
                                <CategoryIcon name={category.icon} />
                                <span className="w-full truncate">
                                    {category.name}
                                </span>
                            </Choice>
                        ))}
                        {shown.length < categories.length && (
                            <Choice
                                picked={false}
                                onPick={() => setAll(true)}
                                className="h-16 border-dashed px-1 text-xs"
                            >
                                {categories.length - shown.length} more
                            </Choice>
                        )}
                    </div>
                    <InputError message={errors.category_id} className="mt-1" />
                </div>
            )}

            <div>
                <Accounts
                    label={accountLabel[kind]}
                    accounts={accounts}
                    value={data.account_id}
                    onPick={(id) => setData('account_id', id)}
                />
                <InputError message={errors.account_id} className="mt-1" />
            </div>
            {kind === 'transfer' && (
                <div>
                    <Accounts
                        label="To"
                        accounts={accounts.filter(
                            (a) => a.id !== data.account_id,
                        )}
                        value={data.to_account_id}
                        onPick={(id) => setData('to_account_id', id)}
                    />
                    <InputError
                        message={errors.to_account_id}
                        className="mt-1"
                    />
                    <p className="mt-2 text-sm text-muted-foreground">
                        Moving money, or paying off a card, does not count as
                        spending.
                    </p>
                </div>
            )}

            {kind === 'expense' && money.group && (
                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-input bg-field px-3 has-focus-visible:outline-3 has-focus-visible:outline-ring">
                    <input
                        type="checkbox"
                        checked={data.shared}
                        onChange={(e) => setData('shared', e.target.checked)}
                        className="size-5 accent-primary outline-none"
                    />
                    <span>Share with {money.group.name}</span>
                </label>
            )}

            <div className="grid grid-cols-[1fr_auto] gap-2">
                <Input
                    aria-label="Note"
                    placeholder="Note, if you like"
                    value={data.note}
                    maxLength={300}
                    onChange={(e) => setData('note', e.target.value)}
                />
                <Input
                    type="date"
                    aria-label="Date"
                    className="w-auto"
                    max={money.today}
                    value={data.happened_on}
                    onChange={(e) => setData('happened_on', e.target.value)}
                />
            </div>
            <InputError message={errors.note ?? errors.happened_on} />

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg has-focus-visible:outline-3 has-focus-visible:outline-ring">
                    <Paperclip className="size-4" />
                    {hasBill ? 'Change bill' : 'Add a photo of the bill'}
                    <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="sr-only"
                        onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';

                            if (file) {
                                setData('bill', await shrinkPhoto(file));
                            }
                        }}
                    />
                </label>
                {data.bill ? (
                    <span className="text-muted-foreground">Bill added</span>
                ) : (
                    entry?.bill &&
                    !data.remove_bill && (
                        <a
                            href={bill.url(entry.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded underline underline-offset-4 focus-ring"
                        >
                            Open bill
                        </a>
                    )
                )}
                {hasBill && (
                    <button
                        type="button"
                        aria-label="Remove bill"
                        onClick={() =>
                            setData({ ...data, bill: null, remove_bill: true })
                        }
                        className="grid size-9 place-items-center rounded-full text-muted-foreground focus-ring hover:text-foreground"
                    >
                        <X className="size-4" />
                    </button>
                )}
            </div>
            <InputError message={errors.bill} />

            <div className="flex gap-2">
                {entry && (
                    <Button
                        type="button"
                        size="lg"
                        variant={sure ? 'destructive' : 'ghost'}
                        className={sure ? '' : 'text-destructive'}
                        onClick={() =>
                            sure
                                ? router.delete(destroy.url(entry.id), {
                                      preserveScroll: true,
                                      preserveState: true,
                                      onSuccess: onDone,
                                  })
                                : setSure(true)
                        }
                    >
                        {sure ? 'Yes, delete it' : 'Delete'}
                    </Button>
                )}
                <Button
                    size="lg"
                    className="flex-1"
                    disabled={
                        form.processing ||
                        !data.amount.trim() ||
                        (kind === 'transfer'
                            ? !data.to_account_id
                            : !data.category_id)
                    }
                >
                    {entry
                        ? 'Save changes'
                        : {
                              expense: 'Add expense',
                              income: 'Add income',
                              transfer: 'Move money',
                          }[kind]}
                </Button>
            </div>
        </form>
    );
}
