import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** One option in a set of buttons where a single one is picked. */
export default function Choice({
    picked,
    onPick,
    className,
    children,
    label,
}: {
    picked: boolean;
    onPick: () => void;
    className?: string;
    children: ReactNode;
    label?: string;
}) {
    return (
        <button
            type="button"
            aria-pressed={picked}
            aria-label={label}
            onClick={onPick}
            className={cn(
                'min-h-11 rounded-xl border border-input bg-field px-3 text-sm focus-ring aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground',
                className,
            )}
        >
            {children}
        </button>
    );
}
