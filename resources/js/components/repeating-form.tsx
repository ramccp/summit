import { Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import Choice from '@/components/choice';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { typed } from '@/lib/money';
import { setup } from '@/routes/money';
import { destroy, store, update } from '@/routes/repeating';
import type { QuickMoney, Repeating, RepeatType } from '@/types';

const TYPES: { key: RepeatType; label: string }[] = [
    { key: 'rent', label: 'Rent I receive' },
    { key: 'emi', label: 'Loan EMI' },
    { key: 'card', label: 'Credit card bill' },
    { key: 'bill', label: 'Bill I pay' },
    { key: 'income', label: 'Other income' },
];

export const EVERY = {
    week: 'Every week',
    month: 'Every month',
    quarter: 'Every 3 months',
    half: 'Every 6 months',
    year: 'Every year',
} as const;

const WORDS = {
    rent: { name: 'House or shop', hint: 'Ground floor', amount: 'Rent' },
    emi: { name: 'Loan', hint: 'Home loan', amount: 'EMI' },
    card: { name: 'Name', hint: 'HDFC card', amount: 'Amount' },
    bill: { name: 'Bill', hint: 'Internet', amount: 'Amount' },
    income: { name: 'Income', hint: 'Salary', amount: 'Amount' },
};

const USUAL = {
    rent: 'Rent',
    emi: 'Loan EMI',
    card: '',
    bill: 'Bills',
    income: 'Salary',
};

const select =
    'h-11 w-full rounded-xl border border-input bg-field px-3 focus-ring';

function Field({
    id,
    label,
    error,
    note,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    note?: string;
    children: ReactNode;
}) {
    return (
        <div className="grid min-w-0 content-start gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {note && <p className="text-sm text-muted-foreground">{note}</p>}
            <InputError message={error} />
        </div>
    );
}

export default function RepeatingForm({
    item,
    onDone,
}: {
    item?: Repeating;
    onDone: () => void;
}) {
    const money = usePage().props.money as QuickMoney;
    const [sure, setSure] = useState(false);
    const usual = (type: RepeatType) =>
        money.categories.find((c) => !c.archived && c.name === USUAL[type])
            ?.id ?? null;
    const form = useForm({
        type: item?.type ?? ('rent' as RepeatType),
        name: item?.name ?? '',
        amount: item ? typed(item.amount) : '',
        every: item?.every ?? ('month' as Repeating['every']),
        starts_on: item?.starts_on ?? money.today,
        ends_on: item?.ends_on ?? '',
        account_id: item?.account_id ?? null,
        category_id: item ? item.category_id : usual('rent'),
        shared: item?.shared ?? false,
        person: item?.person ?? '',
        deposit: item?.deposit ? typed(item.deposit) : '',
        principal: item?.loan ? typed(item.loan.principal) : '',
        rate: item?.loan ? String(item.loan.rate / 100) : '',
    });
    const { data, setData, errors } = form;
    const { type } = data;
    const card = type === 'card';
    const cards = money.accounts.filter(
        (a) => a.kind === 'card' && (!a.archived || a.id === item?.account_id),
    );
    const kind = type === 'rent' || type === 'income' ? 'income' : 'expense';
    const field = (
        name: 'name' | 'amount' | 'person' | 'deposit' | 'principal' | 'rate',
        placeholder: string,
        decimal = false,
    ) => (
        <Input
            id={`rep-${name}`}
            autoComplete="off"
            inputMode={decimal ? 'decimal' : undefined}
            maxLength={80}
            placeholder={placeholder}
            value={data[name]}
            onChange={(e) => setData(name, e.target.value)}
        />
    );

    return (
        <form
            className="grid gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                const options = { preserveScroll: true, onSuccess: onDone };

                if (item) {
                    form.put(update.url(item.id), options);
                } else {
                    form.post(store.url(), options);
                }
            }}
        >
            {!item && (
                <div className="grid grid-cols-2 gap-2">
                    {TYPES.map((one) => (
                        <Choice
                            key={one.key}
                            picked={type === one.key}
                            onPick={() =>
                                setData({
                                    ...data,
                                    type: one.key,
                                    category_id: usual(one.key),
                                    account_id: null,
                                    every: 'month',
                                })
                            }
                        >
                            {one.label}
                        </Choice>
                    ))}
                </div>
            )}
            <Field id="rep-name" label={WORDS[type].name} error={errors.name}>
                {field('name', WORDS[type].hint)}
            </Field>
            {card && (
                <div className="grid gap-2">
                    <span className="text-sm text-muted-foreground">
                        Which card?
                    </span>
                    {cards.length ? (
                        <div className="flex flex-wrap gap-2">
                            {cards.map((one) => (
                                <Choice
                                    key={one.id}
                                    picked={data.account_id === one.id}
                                    onPick={() =>
                                        setData({
                                            ...data,
                                            account_id: one.id,
                                            name: data.name || one.name,
                                        })
                                    }
                                >
                                    {one.name}
                                </Choice>
                            ))}
                        </div>
                    ) : (
                        <p>
                            <Link
                                href={setup.url()}
                                className="rounded underline underline-offset-4 focus-ring"
                            >
                                Add your credit card as an account
                            </Link>{' '}
                            first, then come back here.
                        </p>
                    )}
                    <InputError message={errors.account_id} />
                    <p className="text-sm text-muted-foreground">
                        What you buy with the card counts on the day you buy it.
                        Paying the bill only moves money to the card, so nothing
                        is counted twice.
                    </p>
                </div>
            )}
            {type === 'rent' && (
                <div className="grid grid-cols-2 gap-3">
                    <Field id="rep-person" label="Tenant" error={errors.person}>
                        {field('person', 'Name')}
                    </Field>
                    <Field
                        id="rep-deposit"
                        label="Deposit held"
                        error={errors.deposit}
                    >
                        {field('deposit', '50000', true)}
                    </Field>
                </div>
            )}
            {type === 'emi' && (
                <div className="grid grid-cols-2 gap-3">
                    <Field
                        id="rep-principal"
                        label="Still owed"
                        error={errors.principal}
                    >
                        {field('principal', '850000', true)}
                    </Field>
                    <Field
                        id="rep-rate"
                        label="Interest, % a year"
                        error={errors.rate}
                    >
                        {field('rate', '8.5', true)}
                    </Field>
                    <p className="col-span-2 -mt-1 text-sm text-muted-foreground">
                        Take both from your latest loan statement: what was owed
                        just before the due date below.
                    </p>
                </div>
            )}
            {type === 'bill' && /credit card/i.test(data.name) && (
                <p className="text-sm text-late">
                    For a credit card, pick “Credit card bill” above. As a
                    normal bill, your card spending would be counted twice.
                </p>
            )}
            <div className="grid grid-cols-2 gap-3">
                {!card && (
                    <Field
                        id="rep-amount"
                        label={WORDS[type].amount}
                        error={errors.amount}
                    >
                        {field('amount', '12000', true)}
                    </Field>
                )}
                <Field
                    id="rep-start"
                    label={item?.paidEver ? 'First due' : 'Next due'}
                    error={errors.starts_on}
                >
                    <Input
                        id="rep-start"
                        type="date"
                        disabled={item?.paidEver}
                        value={data.starts_on}
                        onChange={(e) => setData('starts_on', e.target.value)}
                    />
                </Field>
            </div>
            {item?.paidEver && !card && (
                <p className="-mt-2 text-sm text-muted-foreground">
                    A new amount counts from the next unpaid date. Months
                    already paid stay as they were.
                </p>
            )}
            {(type === 'bill' || type === 'income') && (
                <div className="grid grid-cols-2 gap-3">
                    <Field id="rep-every" label="Comes" error={errors.every}>
                        <select
                            id="rep-every"
                            className={select}
                            disabled={item?.paidEver}
                            value={data.every}
                            onChange={(e) =>
                                setData(
                                    'every',
                                    e.target.value as Repeating['every'],
                                )
                            }
                        >
                            {Object.entries(EVERY).map(([key, label]) => (
                                <option key={key} value={key}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field
                        id="rep-category"
                        label="Category"
                        error={errors.category_id}
                    >
                        <select
                            id="rep-category"
                            className={select}
                            value={data.category_id ?? ''}
                            onChange={(e) =>
                                setData('category_id', Number(e.target.value))
                            }
                        >
                            <option value="" disabled>
                                Pick one
                            </option>
                            {money.categories
                                .filter(
                                    (c) =>
                                        c.kind === kind &&
                                        (!c.archived ||
                                            c.id === data.category_id),
                                )
                                .map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                        </select>
                    </Field>
                </div>
            )}
            {(type === 'rent' || type === 'emi') && (
                <InputError message={errors.category_id} />
            )}
            {type !== 'emi' && (
                <Field
                    id="rep-end"
                    label="Ends, if you know"
                    error={errors.ends_on}
                >
                    <Input
                        id="rep-end"
                        type="date"
                        value={data.ends_on}
                        onChange={(e) => setData('ends_on', e.target.value)}
                    />
                </Field>
            )}
            {type === 'bill' && money.group && (
                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-input bg-field px-3 has-focus-visible:outline-3 has-focus-visible:outline-ring">
                    <input
                        type="checkbox"
                        checked={data.shared}
                        onChange={(e) => setData('shared', e.target.checked)}
                        className="size-5 accent-primary outline-none"
                    />
                    <span>Share with {money.group.name} each time</span>
                </label>
            )}
            <div className="flex gap-2">
                {item && (
                    <Button
                        type="button"
                        size="lg"
                        variant={sure ? 'destructive' : 'ghost'}
                        className={sure ? '' : 'text-destructive'}
                        onClick={() =>
                            sure
                                ? router.delete(destroy.url(item.id), {
                                      preserveScroll: true,
                                      onSuccess: onDone,
                                  })
                                : setSure(true)
                        }
                    >
                        {item.paidEver
                            ? sure
                                ? 'Yes, stop it'
                                : 'Stop'
                            : sure
                              ? 'Yes, delete it'
                              : 'Delete'}
                    </Button>
                )}
                <Button
                    size="lg"
                    className="flex-1"
                    disabled={
                        form.processing ||
                        !data.name.trim() ||
                        (card ? !data.account_id : !data.amount.trim())
                    }
                >
                    {item ? 'Save changes' : 'Add'}
                </Button>
            </div>
            {sure && item?.paidEver && (
                <p className="text-sm text-muted-foreground">
                    It will not come up again. Everything already paid is kept.
                </p>
            )}
        </form>
    );
}
