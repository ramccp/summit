import { Link, usePage } from '@inertiajs/react';
import {
    HeartPulse,
    IndianRupee,
    ListTodo,
    Plus,
    Settings,
    Sun,
} from 'lucide-react';
import { SmallTrain } from '@/components/scene';
import { health, money, today } from '@/routes';
import { edit } from '@/routes/profile';
import { index as tasks } from '@/routes/tasks';

/** The stops on the line. The + button stands at the end, under the thumb. */
const stops = [
    { title: 'Today', href: today.url(), match: '/today', icon: Sun },
    { title: 'Money', href: money.url(), match: '/money', icon: IndianRupee },
    { title: 'Health', href: health.url(), match: '/health', icon: HeartPulse },
    { title: 'Tasks', href: tasks.url(), match: '/tasks', icon: ListTodo },
    { title: 'Settings', href: edit.url(), match: '/settings', icon: Settings },
    null,
];

/** The group's money and the bills are part of the Money stop. */
const isAt = (url: string, match: string) =>
    url.startsWith(match) ||
    (match === '/money' && /^\/(group|bills)/.test(url));

/** The menu: a short railway line, with the train standing at the page you are on. */
export default function LineDock({ onAdd }: { onAdd: () => void }) {
    const { url } = usePage();
    const at = stops.findIndex((stop) => stop && isAt(url, stop.match));

    return (
        <>
            {/* The page fades out below the rails, so nothing shows through the train. */}
            <div
                aria-hidden
                className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-36 bg-linear-to-t from-page from-60% to-transparent"
            />
            <nav
                aria-label="Main"
                className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto max-w-xl"
            >
                <div
                    aria-hidden
                    className="absolute inset-x-2 bottom-full h-2 md:inset-x-4"
                >
                    <div className="absolute inset-0 rail" />
                    {at >= 0 && (
                        <div
                            className="absolute bottom-1.5 w-16 -translate-x-1/2 transition-[left] duration-700 ease-in-out"
                            style={{
                                left: `${((at + 0.5) / stops.length) * 100}%`,
                            }}
                        >
                            <SmallTrain />
                        </div>
                    )}
                </div>
                <div className="grid grid-cols-6 items-center rounded-2xl px-2 py-1.5 glass md:px-4">
                    {stops.map((stop) =>
                        stop ? (
                            <Link
                                key={stop.match}
                                href={stop.href}
                                aria-current={
                                    isAt(url, stop.match) ? 'page' : undefined
                                }
                                className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs text-muted-foreground focus-ring hover:text-foreground aria-[current]:font-semibold aria-[current]:text-primary md:text-sm"
                            >
                                <stop.icon className="size-5" />
                                {stop.title}
                            </Link>
                        ) : (
                            <button
                                key="add"
                                type="button"
                                onClick={onAdd}
                                aria-label="Add money, a task or a goal"
                                className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground focus-ring"
                            >
                                <Plus className="size-6" />
                            </button>
                        ),
                    )}
                </div>
            </nav>
        </>
    );
}
