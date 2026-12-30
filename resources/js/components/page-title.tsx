import type { ReactNode } from 'react';

export default function PageTitle({ children }: { children: ReactNode }) {
    return (
        <h1 className="pt-10 pb-8 font-display text-4xl md:pt-14 md:text-5xl">
            {children}
        </h1>
    );
}
