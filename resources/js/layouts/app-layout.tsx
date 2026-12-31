import { router, usePage } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import DottedYear from '@/components/dotted-year';
import LineDock from '@/components/line-dock';
import QuickAdd, { QuickAddContext } from '@/components/quick-add';
import type { Adding } from '@/components/quick-add';
import { RidgeScene } from '@/components/scene';
import SkySwitch from '@/components/sky-switch';
import { logout } from '@/routes';

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const { url, component, props } = usePage<{
        date?: string;
        month?: string;
    }>();
    const [adding, setAdding] = useState<Adding | null>(null);
    // The year of whatever is on screen, so looking back at December 2026 says 2026.
    const year = (
        props.date ??
        props.month ??
        props.money?.today ??
        String(new Date().getFullYear())
    ).slice(0, 4);

    return (
        <div className="relative min-h-svh overflow-x-clip">
            <a
                href="#main"
                className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                Skip to content
            </a>
            {component !== 'today' && (
                <div className="absolute inset-x-0 top-0 h-72 overflow-hidden sky md:h-96">
                    <RidgeScene />
                </div>
            )}

            {/* On a phone the year shares the first line of each page. */}
            <div className="absolute inset-x-0 top-0 z-10 mx-auto flex max-w-6xl items-center justify-end px-4 pt-7 max-md:pointer-events-none md:justify-between md:px-6 md:pt-7">
                <DottedYear year={year} className="w-21 md:w-40" />
                <div className="hidden items-center gap-2 md:flex">
                    <SkySwitch />
                    <button
                        type="button"
                        title={`Log out ${props.auth.user.name}`}
                        aria-label="Log out"
                        onClick={() => {
                            router.flushAll();
                            router.post(logout.url());
                        }}
                        className="grid size-11 place-items-center rounded-full focus-ring glass"
                    >
                        <LogOut className="size-4.5" />
                    </button>
                </div>
            </div>

            <main id="main" className="relative pb-36 md:pt-20">
                <QuickAddContext
                    value={(kind, draft) => setAdding({ kind, draft })}
                >
                    {children}
                </QuickAddContext>
            </main>

            <LineDock
                onAdd={() =>
                    setAdding({
                        kind: url.startsWith('/tasks') ? 'task' : 'expense',
                        draft: { shared: url.startsWith('/group') },
                    })
                }
            />
            {adding && (
                <QuickAdd start={adding} onClose={() => setAdding(null)} />
            )}
        </div>
    );
}
