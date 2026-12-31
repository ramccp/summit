import { usePage } from '@inertiajs/react';
import { ArrowRightLeft, Paperclip } from 'lucide-react';
import CategoryIcon from '@/components/category-icon';
import { formatDay } from '@/lib/dates';
import { rupees } from '@/lib/money';
import type { Entry } from '@/types';

/** One movement of money. Tapping it opens it for changes. */
export default function EntryRow({
    entry,
    onOpen,
    showDay = false,
}: {
    entry: Entry;
    onOpen: () => void;
    showDay?: boolean;
}) {
    const { money } = usePage().props;
    const category = money?.categories.find((c) => c.id === entry.category_id);
    const account = (id: number | null) =>
        money?.accounts.find((a) => a.id === id)?.name ?? '';
    const name =
        entry.kind === 'transfer'
            ? `${account(entry.account_id)} to ${account(entry.to_account_id)}`
            : (category?.name ?? 'No category');
    const detail = [
        showDay &&
            formatDay(entry.happened_on, { day: 'numeric', month: 'short' }),
        // Under its own category there is no need to repeat it.
        entry.note && !showDay && name,
        entry.shared && (money?.group?.name ?? 'Shared'),
        entry.kind === 'transfer' ? 'Moved' : account(entry.account_id),
    ].filter(Boolean);

    return (
        <button
            type="button"
            onClick={onOpen}
            className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left focus-ring hover:bg-accent/60"
        >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
                {entry.kind === 'transfer' ? (
                    <ArrowRightLeft className="size-4.5" aria-hidden />
                ) : (
                    <CategoryIcon name={category?.icon} className="size-4.5" />
                )}
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate">{entry.note || name}</span>
                <span className="block truncate text-sm text-muted-foreground">
                    {detail.join(', ')}
                </span>
            </span>
            {entry.bill && (
                <Paperclip
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-label="Has a bill"
                />
            )}
            <span
                className={`shrink-0 tabular-nums ${entry.kind === 'transfer' ? 'text-muted-foreground' : 'font-medium'}`}
            >
                {entry.kind === 'income' && '+'}
                {rupees(entry.amount)}
            </span>
        </button>
    );
}
