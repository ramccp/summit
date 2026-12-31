import { Head, Link, router, useForm } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import CategoryIcon, { ICONS } from '@/components/category-icon';
import Choice from '@/components/choice';
import InputError from '@/components/input-error';
import Sheet from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { holding, typed } from '@/lib/money';
import { money } from '@/routes';
import * as accountRoutes from '@/routes/accounts';
import * as categoryRoutes from '@/routes/categories';
import type { AccountKind, AccountWithBalance, Category } from '@/types';

type Props = { accounts: AccountWithBalance[]; categories: Category[] };

const stay = { preserveScroll: true, preserveState: true } as const;

const accountKinds: { value: AccountKind; label: string }[] = [
    { value: 'cash', label: 'Cash' },
    { value: 'bank', label: 'Bank' },
    { value: 'upi', label: 'UPI wallet' },
    { value: 'card', label: 'Credit card' },
];

function AccountDialog({
    account,
    onClose,
}: {
    account?: AccountWithBalance;
    onClose: () => void;
}) {
    // On a card people think of what they owe, so show that as a plain number.
    const flip = (kind: AccountKind) => (kind === 'card' ? -1 : 1);
    const form = useForm({
        name: account?.name ?? '',
        kind: account?.kind ?? ('bank' as AccountKind),
        opening: account?.opening
            ? typed(account.opening * flip(account.kind))
            : '',
    });
    const { data, setData, errors } = form;

    return (
        <Sheet
            title={account ? 'Edit account' : 'Add an account'}
            onClose={onClose}
        >
            <form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.transform((fields) => {
                        const amount = fields.opening.trim();

                        return {
                            ...fields,
                            opening:
                                fields.kind !== 'card' || !amount
                                    ? amount
                                    : amount.startsWith('-')
                                      ? amount.slice(1)
                                      : `-${amount}`,
                        };
                    });
                    const options = { ...stay, onSuccess: onClose };

                    if (account) {
                        form.patch(
                            accountRoutes.update.url(account.id),
                            options,
                        );
                    } else {
                        form.post(accountRoutes.store.url(), options);
                    }
                }}
            >
                <div className="grid gap-2">
                    <div className="flex flex-wrap gap-2">
                        {accountKinds.map((option) => (
                            <Choice
                                key={option.value}
                                picked={data.kind === option.value}
                                onPick={() => setData('kind', option.value)}
                            >
                                {option.label}
                            </Choice>
                        ))}
                    </div>
                    {data.kind === 'upi' && (
                        <p className="text-sm text-muted-foreground">
                            Use this for a wallet that holds its own money, like
                            UPI Lite. If your UPI app takes money straight from
                            your bank, just use the bank account.
                        </p>
                    )}
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="account-name">Name</Label>
                    <Input
                        id="account-name"
                        value={data.name}
                        maxLength={60}
                        placeholder={
                            data.kind === 'card' ? 'Credit card' : 'Savings'
                        }
                        onChange={(e) => setData('name', e.target.value)}
                    />
                    <InputError message={errors.name} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="account-opening">
                        {data.kind === 'card'
                            ? 'Owed on it before your first entry here'
                            : 'Money in it before your first entry here'}
                    </Label>
                    <Input
                        id="account-opening"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        value={data.opening}
                        onChange={(e) => setData('opening', e.target.value)}
                    />
                    <InputError message={errors.opening} />
                </div>
                <Button size="lg" disabled={form.processing}>
                    {account ? 'Save account' : 'Add account'}
                </Button>
            </form>
        </Sheet>
    );
}

function CategoryDialog({
    category,
    kind,
    onClose,
}: {
    category?: Category;
    kind: Category['kind'];
    onClose: () => void;
}) {
    const form = useForm({
        name: category?.name ?? '',
        icon: category?.icon ?? 'other',
        kind,
    });

    return (
        <Sheet
            title={category ? 'Edit category' : 'Add a category'}
            onClose={onClose}
        >
            <form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    const options = { ...stay, onSuccess: onClose };

                    if (category) {
                        form.patch(
                            categoryRoutes.update.url(category.id),
                            options,
                        );
                    } else {
                        form.post(categoryRoutes.store.url(), options);
                    }
                }}
            >
                <div className="grid gap-2">
                    <Label htmlFor="category-name">Name</Label>
                    <Input
                        id="category-name"
                        value={form.data.name}
                        maxLength={60}
                        onChange={(e) => form.setData('name', e.target.value)}
                    />
                    <InputError message={form.errors.name} />
                </div>
                <div
                    role="group"
                    aria-label="Picture"
                    className="grid grid-cols-5 gap-2"
                >
                    {Object.keys(ICONS).map((icon) => (
                        <Choice
                            key={icon}
                            label={icon}
                            picked={form.data.icon === icon}
                            onPick={() => form.setData('icon', icon)}
                            className="grid place-items-center"
                        >
                            <CategoryIcon name={icon} />
                        </Choice>
                    ))}
                </div>
                <Button size="lg" disabled={form.processing}>
                    {category ? 'Save category' : 'Add category'}
                </Button>
            </form>
        </Sheet>
    );
}

function Row({
    name,
    icon,
    aside,
    archived,
    onEdit,
    onRemove,
    onRestore,
}: {
    name: string;
    icon?: string;
    aside?: string;
    archived: boolean;
    onEdit: () => void;
    onRemove: () => void;
    onRestore: () => void;
}) {
    const button =
        'min-h-10 rounded-lg px-2 text-sm text-muted-foreground focus-ring hover:text-foreground';

    return (
        <div className="flex items-center gap-2 py-0.5">
            {icon && <CategoryIcon name={icon} />}
            <span
                className={`min-w-0 flex-1 truncate ${archived ? 'text-muted-foreground' : ''}`}
            >
                {name}
            </span>
            {aside && <span className="text-sm tabular-nums">{aside}</span>}
            {archived ? (
                <button
                    type="button"
                    className={button}
                    aria-label={`Bring back ${name}`}
                    onClick={onRestore}
                >
                    Bring back
                </button>
            ) : (
                <>
                    <button
                        type="button"
                        className={button}
                        aria-label={`Edit ${name}`}
                        onClick={onEdit}
                    >
                        Edit
                    </button>
                    <button
                        type="button"
                        className={button}
                        aria-label={`Remove ${name}`}
                        onClick={onRemove}
                    >
                        Remove
                    </button>
                </>
            )}
        </div>
    );
}

type Editing =
    | { what: 'account'; item?: AccountWithBalance }
    | { what: 'category'; item?: Category; kind: Category['kind'] };

export default function MoneySetup({ accounts, categories }: Props) {
    const [editing, setEditing] = useState<Editing | null>(null);
    const [problem, setProblem] = useState('');
    const byArchived = (a: { archived: boolean }, b: { archived: boolean }) =>
        Number(a.archived) - Number(b.archived);

    return (
        <>
            <Head title="Accounts and categories" />
            <div className="relative mx-auto max-w-4xl px-4 md:px-6">
                <header className="pt-6 pb-6 md:pt-4">
                    <Link
                        href={money.url()}
                        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-[0.95rem] font-medium focus-ring"
                    >
                        <ChevronLeft className="size-5" />
                        Money
                    </Link>
                    <h1 className="max-w-[14ch] font-display text-3xl md:max-w-none md:text-5xl">
                        Accounts and categories
                    </h1>
                </header>
                <div className="grid items-start gap-4 md:grid-cols-2">
                    <section className="rounded-3xl p-5 glass md:col-span-2 md:px-6">
                        <div className="mb-1 flex items-center justify-between gap-3">
                            <h2 className="font-display text-lg">Accounts</h2>
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setEditing({ what: 'account' })}
                            >
                                Add account
                            </Button>
                        </div>
                        <p className="mb-2 max-w-[60ch] text-sm text-muted-foreground">
                            Edit an account to enter what it held before your
                            first entry here. Then the balances match your real
                            ones.
                        </p>
                        <InputError message={problem} className="mb-2" />
                        {[...accounts].sort(byArchived).map((account) => (
                            <Row
                                key={account.id}
                                name={account.name}
                                aside={holding(account)}
                                archived={account.archived}
                                onEdit={() =>
                                    setEditing({
                                        what: 'account',
                                        item: account,
                                    })
                                }
                                onRemove={() =>
                                    router.delete(
                                        accountRoutes.destroy.url(account.id),
                                        {
                                            ...stay,
                                            onSuccess: () => setProblem(''),
                                            onError: (errors) =>
                                                setProblem(errors.account),
                                        },
                                    )
                                }
                                onRestore={() =>
                                    router.put(
                                        accountRoutes.restore.url(account.id),
                                        {},
                                        stay,
                                    )
                                }
                            />
                        ))}
                    </section>
                    {(['expense', 'income'] as const).map((kind) => (
                        <section
                            key={kind}
                            className="rounded-3xl p-5 glass md:px-6"
                        >
                            <div className="mb-1 flex items-center justify-between gap-3">
                                <h2 className="font-display text-lg">
                                    {kind === 'expense'
                                        ? 'Spent on'
                                        : 'Received from'}
                                </h2>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() =>
                                        setEditing({ what: 'category', kind })
                                    }
                                >
                                    Add category
                                </Button>
                            </div>
                            {categories
                                .filter((category) => category.kind === kind)
                                .sort(byArchived)
                                .map((category) => (
                                    <Row
                                        key={category.id}
                                        name={category.name}
                                        icon={category.icon}
                                        archived={category.archived}
                                        onEdit={() =>
                                            setEditing({
                                                what: 'category',
                                                kind,
                                                item: category,
                                            })
                                        }
                                        onRemove={() =>
                                            router.delete(
                                                categoryRoutes.destroy.url(
                                                    category.id,
                                                ),
                                                stay,
                                            )
                                        }
                                        onRestore={() =>
                                            router.put(
                                                categoryRoutes.restore.url(
                                                    category.id,
                                                ),
                                                {},
                                                stay,
                                            )
                                        }
                                    />
                                ))}
                        </section>
                    ))}
                </div>
            </div>
            {editing?.what === 'account' && (
                <AccountDialog
                    account={editing.item}
                    onClose={() => setEditing(null)}
                />
            )}
            {editing?.what === 'category' && (
                <CategoryDialog
                    category={editing.item}
                    kind={editing.kind}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    );
}
