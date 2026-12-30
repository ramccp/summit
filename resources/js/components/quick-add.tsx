import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { store as storeGoal } from '@/routes/goals';
import { store as storeTask } from '@/routes/tasks';

/** The phone's + button. Adds to the day on screen, or to today elsewhere. */
export default function QuickAdd({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { props } = usePage<{ date?: string; today?: string }>();
    const [title, setTitle] = useState('');
    const [kind, setKind] = useState<'task' | 'goal'>('task');
    const [busy, setBusy] = useState(false);
    // Without a day from the server, use the phone's own calendar.
    const day =
        props.date ?? props.today ?? new Date().toLocaleDateString('en-CA');

    const save = (event: React.FormEvent) => {
        event.preventDefault();

        if (!title.trim()) {
            return;
        }

        router.post(
            kind === 'task' ? storeTask.url() : storeGoal.url(),
            kind === 'task' ? { title, due_on: day } : { title, day },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onSuccess: () => {
                    setTitle('');
                    onOpenChange(false);
                },
            },
        );
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                aria-describedby={undefined}
                className="top-auto bottom-3 translate-y-0 rounded-3xl sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2"
            >
                <DialogTitle className="font-display text-xl font-normal">
                    Add to the day
                </DialogTitle>
                <form onSubmit={save} className="grid gap-4">
                    <div className="grid grid-cols-2 gap-2">
                        {(['task', 'goal'] as const).map((option) => (
                            <button
                                key={option}
                                type="button"
                                aria-pressed={kind === option}
                                onClick={() => setKind(option)}
                                className="h-11 rounded-xl border border-input focus-ring aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                            >
                                {option === 'task' ? 'Task' : 'Goal'}
                            </button>
                        ))}
                    </div>
                    <Input
                        autoFocus
                        value={title}
                        maxLength={200}
                        aria-label={kind === 'task' ? 'Task' : 'Goal'}
                        placeholder={
                            kind === 'task'
                                ? 'Pay the electricity bill'
                                : 'Walk 6,000 steps'
                        }
                        onChange={(event) => setTitle(event.target.value)}
                    />
                    <Button size="lg" disabled={busy || !title.trim()}>
                        {kind === 'task' ? 'Add task' : 'Add goal'}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
