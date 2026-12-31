import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, dueLabel } from '@/lib/dates';
import { gym, health } from '@/routes';
import { progress } from '@/routes/health';
import { index as plans } from '@/routes/plans';

type View = 'day' | 'gym' | 'plans' | 'progress';

/** The day arrows, and the four parts of health. */
export default function HealthHeader({
    view,
    date,
    today,
}: {
    view: View;
    date?: string;
    today: string;
}) {
    const tabs: { key: View; label: string; href: string }[] = [
        { key: 'day', label: 'Food', href: health.url(date) },
        { key: 'gym', label: 'Gym', href: gym.url(date) },
        { key: 'plans', label: 'Plans', href: plans.url() },
        { key: 'progress', label: 'Progress', href: progress.url() },
    ];
    const to = view === 'gym' ? gym : health;
    const arrow = 'grid size-11 place-items-center rounded-full focus-ring';

    return (
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-6 pb-6 md:pt-4">
            <div>
                {date && (
                    <div className="-ml-3 flex items-center">
                        <Link
                            href={to.url(addDays(date, -1))}
                            aria-label="Previous day"
                            className={arrow}
                        >
                            <ChevronLeft className="size-5" />
                        </Link>
                        <span className="text-[0.95rem] font-medium">
                            {dueLabel(date, today)}
                        </span>
                        {date < today ? (
                            <Link
                                href={to.url(addDays(date, 1))}
                                aria-label="Next day"
                                className={arrow}
                            >
                                <ChevronRight className="size-5" />
                            </Link>
                        ) : (
                            <span className="size-11" />
                        )}
                        {date < addDays(today, -1) && (
                            <Link
                                href={to.url()}
                                className="rounded-full px-3 py-1.5 text-sm focus-ring glass"
                            >
                                Back to today
                            </Link>
                        )}
                    </div>
                )}
                <h1 className="font-display text-4xl md:text-5xl">Health</h1>
            </div>
            <nav
                aria-label="Health"
                className="flex rounded-full p-1 glass max-md:w-full"
            >
                {tabs.map((tab) => (
                    <Link
                        key={tab.key}
                        href={tab.href}
                        aria-current={tab.key === view ? 'page' : undefined}
                        className="rounded-full px-3 py-2 text-center text-muted-foreground focus-ring hover:text-foreground aria-[current]:bg-primary aria-[current]:text-primary-foreground max-md:flex-1 md:px-5"
                    >
                        {tab.label}
                    </Link>
                ))}
            </nav>
        </header>
    );
}
