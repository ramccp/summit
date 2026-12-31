import { useForm, usePage } from '@inertiajs/react';
import Choice from '@/components/choice';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { typed } from '@/lib/money';
import { pay } from '@/routes/repeating';
import type { Due, QuickMoney } from '@/types';

/** Records a payment. It becomes an ordinary entry, so it is counted once. */
export default function PayForm({
    due,
    extra,
    onDone,
}: {
    due?: Due;
    /** A loan taking an extra payment, which belongs to no due date. */
    extra?: { id: number; account_id: number | null; amount: string };
    onDone: () => void;
}) {
    const money = usePage().props.money as QuickMoney;
    const card = due?.type === 'card';
    const accounts = money.accounts.filter(
        (account) =>
            !account.archived && !(card && account.id === due.account_id),
    );
    const wanted =
        (card
            ? accounts.find((account) => account.kind === 'bank')?.id
            : due?.account_id) ??
        extra?.account_id ??
        money.lastAccount;
    const form = useForm({
        due_on: due?.due_on ?? null,
        amount: due
            ? due.amount
                ? typed(due.amount - due.paid)
                : ''
            : (extra?.amount ?? ''),
        happened_on: money.today,
        account_id: (accounts.find((a) => a.id === wanted) ?? accounts[0])?.id,
        shared: due?.shared ?? false,
    });
    const { data, setData, errors } = form;
    const income = due?.kind === 'income';

    return (
        <form
            className="grid gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(pay.url((due?.id ?? extra?.id) as number), {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: onDone,
                });
            }}
        >
            <div className="grid gap-1.5">
                <Label htmlFor="pay-amount">
                    {income ? 'Amount received' : 'Amount paid'}
                </Label>
                <Input
                    id="pay-amount"
                    inputMode="decimal"
                    autoComplete="off"
                    className="h-13 font-display text-2xl md:text-2xl"
                    value={data.amount}
                    onChange={(e) => setData('amount', e.target.value)}
                />
                {card && (
                    <p className="text-sm text-muted-foreground">
                        This is all you owe on the card now. Change it to what
                        your statement asks for. It does not count as spending
                        again.
                    </p>
                )}
                <InputError message={errors.amount} />
            </div>
            <div
                role="group"
                aria-label={income ? 'Received in' : 'Paid from'}
                className="grid gap-1.5"
            >
                <span className="text-sm text-muted-foreground">
                    {income ? 'Received in' : 'Paid from'}
                </span>
                <div className="flex flex-wrap gap-2">
                    {accounts.map((account) => (
                        <Choice
                            key={account.id}
                            picked={data.account_id === account.id}
                            onPick={() => setData('account_id', account.id)}
                        >
                            {account.name}
                        </Choice>
                    ))}
                </div>
                <InputError message={errors.account_id} />
            </div>
            <div className="grid gap-1.5">
                <Label htmlFor="pay-date">On</Label>
                <Input
                    id="pay-date"
                    type="date"
                    max={money.today}
                    value={data.happened_on}
                    onChange={(e) => setData('happened_on', e.target.value)}
                />
                <InputError message={errors.happened_on} />
            </div>
            {due?.type === 'bill' && money.group && (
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
            <Button size="lg" disabled={form.processing || !data.amount.trim()}>
                {income ? 'Save as received' : 'Save as paid'}
            </Button>
        </form>
    );
}
