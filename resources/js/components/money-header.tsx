import { Link, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDay } from '@/lib/dates';
import {
    bills as billsRoute,
    group as groupRoute,
    money as moneyRoute,
} from '@/routes';

/** Month arrows, and the switch between your own money, the group's and the bills. */
export default function MoneyHeader({
    month,
    today,
    view,
}: {
    month?: string;
    today?: string;
    view: 'mine' | 'group' | 'bills';
}) {
    const { money } = usePage().props;
    const to = { mine: moneyRoute, group: groupRoute, bills: billsRoute }[view];
    const tabs = [
        { key: 'mine', label: 'Mine', href: moneyRoute.url(month) },
        {
            key: 'group',
            label: money?.group?.name ?? 'Family',
            href: groupRoute.url(month),
        },
        { key: 'bills', label: 'Bills', href: billsRoute.url(month) },
    ];
    const arrow = 'grid size-11 place-items-center rounded-full focus-ring';

    return (
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-6 pb-6 md:pt-4">
            <div>
                {month && today && (
                    <div className="-ml-3 flex items-center">
                        <Link
                            href={to.url(
                                addDays(`${month}-01`, -1).slice(0, 7),
                            )}
                            aria-label="Previous month"
                            className={arrow}
                        >
                            <ChevronLeft className="size-5" />
                        </Link>
                        <span className="text-[0.95rem] font-medium">
                            {formatDay(`${month}-01`, {
                                month: 'long',
                                year: 'numeric',
                            })}
                        </span>
                        <Link
                            href={to.url(addDays(`${month}-28`, 4).slice(0, 7))}
                            aria-label="Next month"
                            className={arrow}
                        >
                            <ChevronRight className="size-5" />
                        </Link>
                        {month !== today.slice(0, 7) && (
                            <Link
                                href={to.url()}
                                className="rounded-full px-3 py-1.5 text-sm focus-ring glass"
                            >
                                This month
                            </Link>
                        )}
                    </div>
                )}
                <h1 className="font-display text-4xl md:text-5xl">Money</h1>
            </div>
            <nav
                aria-label="Money"
                className="flex max-w-full rounded-full p-1 glass max-md:w-full"
            >
                {tabs.map((tab) => (
                    <Link
                        key={tab.key}
                        href={tab.href}
                        aria-current={tab.key === view ? 'page' : undefined}
                        className="min-w-0 truncate rounded-full px-5 py-2 text-center text-muted-foreground focus-ring hover:text-foreground aria-[current]:bg-primary aria-[current]:text-primary-foreground max-md:flex-1 max-md:px-2 md:max-w-60"
                    >
                        {tab.label}
                    </Link>
                ))}
            </nav>
        </header>
    );
}
