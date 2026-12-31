import { router, usePage } from '@inertiajs/react';
import { createContext, useContext, useState } from 'react';
import Choice from '@/components/choice';
import EntryForm from '@/components/entry-form';
import Sheet from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { store as storeGoal } from '@/routes/goals';
import { store as storeTask } from '@/routes/tasks';

export type AddKind = 'expense' | 'income' | 'transfer' | 'task' | 'goal';

export type Draft = {
    amount?: string;
    note?: string;
    happened_on?: string;
    category_id?: number | null;
    shared?: boolean;
};

export type Adding = { kind: AddKind; draft?: Draft };

export const QuickAddContext = createContext<
    (kind: AddKind, draft?: Draft) => void
>(() => {});

/** Opens the add sheet from anywhere on a page. */
export const useQuickAdd = () => useContext(QuickAddContext);

const kinds: { value: AddKind; label: string }[] = [
    { value: 'expense', label: 'Spent' },
    { value: 'income', label: 'Received' },
    { value: 'transfer', label: 'Moved' },
    { value: 'task', label: 'Task' },
    { value: 'goal', label: 'Goal' },
];

function ToDo({
    kind,
    day,
    onDone,
}: {
    kind: 'task' | 'goal';
    day: string;
    onDone: () => void;
}) {
    const [title, setTitle] = useState('');
    const [busy, setBusy] = useState(false);
    const task = kind === 'task';

    return (
        <form
            className="grid gap-4"
            onSubmit={(event) => {
                event.preventDefault();

                if (title.trim()) {
                    router.post(
                        task ? storeTask.url() : storeGoal.url(),
                        task ? { title, due_on: day } : { title, day },
                        {
                            preserveScroll: true,
                            preserveState: true,
                            onStart: () => setBusy(true),
                            onFinish: () => setBusy(false),
                            onSuccess: onDone,
                        },
                    );
                }
            }}
        >
            <Input
                autoFocus
                value={title}
                maxLength={200}
                aria-label={task ? 'Task' : 'Goal'}
                placeholder={
                    task ? 'Pay the electricity bill' : 'Walk 6,000 steps'
                }
                onChange={(event) => setTitle(event.target.value)}
            />
            <Button size="lg" disabled={busy || !title.trim()}>
                {task ? 'Add task' : 'Add goal'}
            </Button>
        </form>
    );
}

/** The + button. Uses the day on screen, or today elsewhere. */
export default function QuickAdd({
    start,
    onClose,
}: {
    start: Adding;
    onClose: () => void;
}) {
    const { props } = usePage<{ date?: string }>();
    const [kind, setKind] = useState(start.kind);
    const today = props.money?.today ?? new Date().toLocaleDateString('en-CA');
    const day = props.date ?? today;

    return (
        <Sheet title="Add" onClose={onClose}>
            <div role="group" aria-label="What to add" className="flex gap-1.5">
                {kinds.map((option) => (
                    <Choice
                        key={option.value}
                        picked={kind === option.value}
                        onPick={() => setKind(option.value)}
                        className="flex-auto px-1.5"
                    >
                        {option.label}
                    </Choice>
                ))}
            </div>
            {kind === 'task' || kind === 'goal' ? (
                <ToDo key={kind} kind={kind} day={day} onDone={onClose} />
            ) : (
                <EntryForm
                    key={kind}
                    kind={kind}
                    draft={start.draft}
                    // Money can only have moved today or earlier.
                    day={day > today ? today : day}
                    onDone={onClose}
                />
            )}
        </Sheet>
    );
}
