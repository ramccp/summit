import { Link, router, usePage } from '@inertiajs/react';
import { ListTodo, LogOut, Mountain, Plus, Settings } from 'lucide-react';
import { useState } from 'react';
import Logo from '@/components/logo';
import QuickAdd from '@/components/quick-add';
import { RidgeScene } from '@/components/scene';
import { cn } from '@/lib/utils';
import { logout, today } from '@/routes';
import { edit } from '@/routes/profile';
import { index as tasks } from '@/routes/tasks';

const links = [
    { title: 'Today', href: today.url(), match: '/today', icon: Mountain },
    { title: 'Tasks', href: tasks.url(), match: '/tasks', icon: ListTodo },
    { title: 'Settings', href: edit.url(), match: '/settings', icon: Settings },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const { url, component, props } = usePage();
    const [adding, setAdding] = useState(false);
    const onToday = component === 'today';

    const item = (link: (typeof links)[number], mobile: boolean) => (
        <Link
            key={link.match}
            href={link.href}
            aria-current={url.startsWith(link.match) ? 'page' : undefined}
            className={cn(
                'flex items-center rounded-xl text-muted-foreground focus-ring hover:text-foreground',
                mobile
                    ? 'min-h-12 flex-1 flex-col justify-center gap-0.5 text-xs aria-[current]:text-primary'
                    : 'h-11 gap-3 px-3 text-[0.95rem] aria-[current]:bg-primary aria-[current]:text-primary-foreground',
            )}
        >
            <link.icon className="size-5" />
            {link.title}
        </Link>
    );

    return (
        <div className="relative min-h-svh overflow-x-clip">
            <a
                href="#main"
                className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                Skip to content
            </a>
            {!onToday && (
                <div className="absolute inset-x-0 top-0 h-72 overflow-hidden sky">
                    <RidgeScene />
                </div>
            )}

            <aside className="fixed inset-y-4 left-4 z-20 hidden w-52 flex-col rounded-3xl p-3 glass md:flex">
                <Logo className="flex items-center gap-2.5 px-2 pt-2 pb-6" />
                <nav className="flex flex-col gap-1" aria-label="Main">
                    {links.map((link) => item(link, false))}
                </nav>
                <div className="mt-auto flex items-center gap-2 pl-3">
                    <span className="min-w-0 flex-1 truncate text-sm">
                        {props.auth.user.name}
                    </span>
                    <button
                        type="button"
                        title="Log out"
                        aria-label="Log out"
                        onClick={() => {
                            router.flushAll();
                            router.post(logout.url());
                        }}
                        className="grid size-10 place-items-center rounded-xl text-muted-foreground focus-ring hover:text-foreground"
                    >
                        <LogOut className="size-4.5" />
                    </button>
                </div>
            </aside>

            <main id="main" className="relative pb-28 md:pb-10 md:pl-60">
                {children}
            </main>

            <nav
                aria-label="Main"
                className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex items-center rounded-2xl px-2 py-1 glass md:hidden"
            >
                {item(links[0], true)}
                {item(links[1], true)}
                <button
                    type="button"
                    onClick={() => setAdding(true)}
                    aria-label="Add a task or goal"
                    className="order-first mx-1 grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground focus-ring"
                >
                    <Plus className="size-6" />
                </button>
                {item(links[2], true)}
            </nav>
            <QuickAdd open={adding} onOpenChange={setAdding} />
        </div>
    );
}
