import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';
import PayForm from '@/components/pay-form';
import Sheet from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { dueLabel } from '@/lib/dates';
import { rupees } from '@/lib/money';
import { skip } from '@/routes/repeating';
import type { Due } from '@/types';

/** When it is due, or what became of it, always in words. */
function status(due: Due, today: string): string {
    const day = dueLabel(due.due_on, today).replace(
        /^(Today|Tomorrow|Yesterday)$/,
        (word) => word.toLowerCase(),
    );

    switch (due.state) {
        case 'paid':
            return `${due.kind === 'income' ? 'Received' : 'Paid'}, was due ${day}`;
        case 'skipped':
            return `Skipped, ${day}`;
        case 'part':
            return `${rupees(due.paid)} of ${rupees(due.amount)} ${due.kind === 'income' ? 'received' : 'paid'}, due ${day}`;
        case 'late':
            return `Late, was due ${day}`;
        default:
            return `Due ${day}`;
    }
}

export default function DueList({
    dues,
    today,
}: {
    dues: Due[];
    today: string;
}) {
    const [paying, setPaying] = useState<Due | null>(null);

    return (
        <>
            {dues.map((due) => {
                const open = ['due', 'part', 'late'].includes(due.state);

                return (
                    <div
                        key={`${due.id}-${due.due_on}`}
                        className="flex min-h-14 items-center gap-3 py-1.5"
                    >
                        <span className="min-w-0 flex-1">
                            <span
                                className={`block truncate ${open ? '' : 'text-muted-foreground'}`}
                            >
                                {due.name}
                                {due.person && `, ${due.person}`}
                            </span>
                            <span
                                className={`block text-sm ${due.state === 'late' ? 'text-late' : 'text-muted-foreground'}`}
                            >
                                {status(due, today)}
                            </span>
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">
                            {due.kind === 'income' && '+'}
                            {due.type === 'card' && open && !due.amount
                                ? 'Not known yet'
                                : rupees(
                                      open ? due.amount - due.paid : due.amount,
                                  )}
                        </span>
                        {open ? (
                            <Button
                                size="sm"
                                variant="secondary"
                                className="w-20 shrink-0"
                                aria-label={`${due.kind === 'income' ? 'Received' : 'Paid'}: ${due.name}`}
                                onClick={() => setPaying(due)}
                            >
                                {due.kind === 'income' ? 'Received' : 'Paid'}
                            </Button>
                        ) : due.state === 'paid' ? (
                            <span className="grid w-20 shrink-0 place-items-center">
                                <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                                    <Check
                                        aria-hidden
                                        className="size-4"
                                        strokeWidth={3}
                                    />
                                </span>
                            </span>
                        ) : (
                            <Button
                                size="sm"
                                variant="ghost"
                                className="w-20 shrink-0"
                                aria-label={`Undo skipping ${due.name}`}
                                onClick={() =>
                                    router.put(
                                        skip.url(due.id),
                                        { due_on: due.due_on },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Undo
                            </Button>
                        )}
                    </div>
                );
            })}
            {paying && (
                <Sheet title={paying.name} onClose={() => setPaying(null)}>
                    <PayForm due={paying} onDone={() => setPaying(null)} />
                    {paying.type !== 'emi' && paying.paid === 0 && (
                        <Button
                            variant="ghost"
                            onClick={() =>
                                router.put(
                                    skip.url(paying.id),
                                    { due_on: paying.due_on },
                                    {
                                        preserveScroll: true,
                                        onSuccess: () => setPaying(null),
                                    },
                                )
                            }
                        >
                            Nothing due this time, skip it
                        </Button>
                    )}
                </Sheet>
            )}
        </>
    );
}
