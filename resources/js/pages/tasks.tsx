import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import AddLine from '@/components/add-line';
import PageTitle from '@/components/page-title';
import TaskDialog from '@/components/task-dialog';
import TickRow from '@/components/tick-row';
import { dueLabel } from '@/lib/dates';
import { store, update } from '@/routes/tasks';
import type { Task } from '@/types';

type Props = { today: string; open: Task[]; done: Task[] };

export default function Tasks({ today, open, done }: Props) {
    const [editing, setEditing] = useState<Task | null>(null);
    const groups = [
        {
            title: 'Late',
            items: open.filter((t) => t.due_on && t.due_on < today),
        },
        { title: 'Today', items: open.filter((t) => t.due_on === today) },
        {
            title: 'Coming up',
            items: open.filter((t) => t.due_on && t.due_on > today),
        },
        { title: 'No date', items: open.filter((t) => !t.due_on) },
        { title: 'Done', items: done },
    ].filter((group) => group.items.length > 0);

    return (
        <>
            <Head title="Tasks" />
            <div className="relative mx-auto max-w-3xl px-4 md:px-6">
                <PageTitle>Tasks</PageTitle>
                <div className="rounded-3xl p-5 glass md:p-6">
                    <AddLine
                        label="New task"
                        placeholder="Add a task, and pick its day later"
                        url={store.url()}
                        extra={{ due_on: null }}
                    />
                    {groups.length === 0 && (
                        <p className="pt-6 pb-2 text-muted-foreground">
                            Nothing here yet. Tasks you add without a day wait
                            here until you give them one.
                        </p>
                    )}
                    {groups.map((group) => (
                        <section key={group.title} className="mt-6">
                            <h2 className="font-display text-lg">
                                {group.title}
                            </h2>
                            {group.items.map((task) => (
                                <TickRow
                                    key={task.id}
                                    title={task.title}
                                    done={task.done_on !== null}
                                    onToggle={() =>
                                        router.patch(
                                            update.url(task.id),
                                            { done: task.done_on === null },
                                            {
                                                preserveScroll: true,
                                                preserveState: true,
                                            },
                                        )
                                    }
                                    onOpen={() => setEditing(task)}
                                    aside={
                                        (task.done_on ??
                                            (group.title !== 'Today' &&
                                                task.due_on)) && (
                                            <span
                                                className={`shrink-0 text-sm ${group.title === 'Late' ? 'text-late' : 'text-muted-foreground'}`}
                                            >
                                                {dueLabel(
                                                    (task.done_on ??
                                                        task.due_on) as string,
                                                    today,
                                                )}
                                            </span>
                                        )
                                    }
                                />
                            ))}
                        </section>
                    ))}
                </div>
            </div>
            {editing && (
                <TaskDialog
                    task={editing}
                    today={today}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    );
}
