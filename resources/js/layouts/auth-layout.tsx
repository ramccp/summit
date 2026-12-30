import Logo from '@/components/logo';
import { MountainScene } from '@/components/scene';

export default function AuthLayout({
    title = '',
    description = '',
    children,
}: {
    title?: string;
    description?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="relative flex min-h-svh items-end justify-center overflow-hidden p-4 sky sm:items-center lg:justify-start lg:pl-[9vw]">
            <MountainScene total={5} done={2} />
            <main className="relative w-full max-w-sm rounded-3xl p-6 glass sm:p-8">
                <Logo className="mb-6 flex items-center gap-2.5" />
                <h1 className="font-display text-2xl">{title}</h1>
                {description && (
                    <p className="mt-1 mb-6 text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
                {children}
            </main>
        </div>
    );
}
