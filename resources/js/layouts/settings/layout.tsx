import { Link, router, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import PageTitle from '@/components/page-title';
import { Button } from '@/components/ui/button';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { logout } from '@/routes';
import { edit as editAppearance } from '@/routes/appearance';
import { index as members } from '@/routes/members';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const { auth } = usePage().props;
    const tabs = [
        { title: 'Profile', href: edit() },
        { title: 'Security', href: editSecurity() },
        { title: 'Sky', href: editAppearance() },
        ...(auth.user.is_admin ? [{ title: 'Members', href: members() }] : []),
    ];

    return (
        <div className="relative mx-auto max-w-3xl px-4 md:px-6">
            <PageTitle>Settings</PageTitle>
            <div className="rounded-3xl p-5 glass md:p-8">
                <nav
                    className="-mx-1 mb-8 flex flex-wrap gap-1"
                    aria-label="Settings"
                >
                    {tabs.map((tab) => (
                        <Link
                            key={tab.title}
                            href={tab.href}
                            aria-current={
                                isCurrentOrParentUrl(tab.href)
                                    ? 'page'
                                    : undefined
                            }
                            className="rounded-full px-4 py-2 text-muted-foreground focus-ring hover:text-foreground aria-[current]:bg-accent aria-[current]:text-foreground"
                        >
                            {tab.title}
                        </Link>
                    ))}
                </nav>
                <div className="max-w-xl space-y-12">{children}</div>
                <Button
                    variant="secondary"
                    className="mt-12 md:hidden"
                    onClick={() => {
                        router.flushAll();
                        router.post(logout.url());
                    }}
                >
                    Log out
                </Button>
            </div>
        </div>
    );
}
