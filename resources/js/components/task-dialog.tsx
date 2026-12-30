import { router, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addDays } from '@/lib/dates';
import { destroy, update } from '@/routes/tasks';
import type { Task } from '@/types';

export default function TaskDialog({
    task,
    today,
    onClose,
}: {
    task: Task;
    today: string;
    onClose: () => void;
}) {
    const form = useForm({
        title: task.title,
        notes: task.notes ?? '',
        due_on: task.due_on ?? '',
    });

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent aria-describedby={undefined} className="rounded-3xl">
                <DialogTitle className="font-display text-xl font-normal">
                    Edit task
                </DialogTitle>
                <form
                    className="grid gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.patch(update.url(task.id), {
                            preserveScroll: true,
                            onSuccess: onClose,
                        });
                    }}
                >
                    <div className="grid gap-2">
                        <Label htmlFor="task-title">Task</Label>
                        <Input
                            id="task-title"
                            value={form.data.title}
                            maxLength={200}
                            onChange={(e) =>
                                form.setData('title', e.target.value)
                            }
                        />
                        <InputError message={form.errors.title} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="task-due">Day</Label>
                        <Input
                            id="task-due"
                            type="date"
                            value={form.data.due_on}
                            onChange={(e) =>
                                form.setData('due_on', e.target.value)
                            }
                        />
                        <div className="flex flex-wrap gap-2">
                            {[
                                { label: 'Today', value: today },
                                {
                                    label: 'Tomorrow',
                                    value: addDays(today, 1),
                                },
                                {
                                    label: 'Next week',
                                    value: addDays(today, 7),
                                },
                                { label: 'No date', value: '' },
                            ].map((option) => (
                                <Button
                                    key={option.label}
                                    type="button"
                                    size="sm"
                                    variant={
                                        form.data.due_on === option.value
                                            ? 'default'
                                            : 'secondary'
                                    }
                                    onClick={() =>
                                        form.setData('due_on', option.value)
                                    }
                                >
                                    {option.label}
                                </Button>
                            ))}
                        </div>
                        <InputError message={form.errors.due_on} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="task-notes">Notes</Label>
                        <textarea
                            id="task-notes"
                            rows={3}
                            value={form.data.notes}
                            maxLength={5000}
                            onChange={(e) =>
                                form.setData('notes', e.target.value)
                            }
                            className="rounded-xl border border-input bg-field px-3 py-2 text-base focus-ring md:text-sm"
                        />
                        <InputError message={form.errors.notes} />
                    </div>
                    <div className="flex justify-between gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() =>
                                router.delete(destroy.url(task.id), {
                                    preserveScroll: true,
                                    onSuccess: onClose,
                                })
                            }
                        >
                            Delete task
                        </Button>
                        <Button disabled={form.processing}>Save changes</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
