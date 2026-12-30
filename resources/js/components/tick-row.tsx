import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** One thing that can be ticked off. Used for tasks, goals and the priority. */
export default function TickRow({
    title,
    done,
    onToggle,
    onOpen,
    aside,
    className,
}: {
    title: string;
    done: boolean;
    onToggle: () => void;
    onOpen?: () => void;
    aside?: ReactNode;
    className?: string;
}) {
    const text = cn(
        'min-w-0 flex-1 py-2.5 text-left break-words',
        done && 'text-muted-foreground line-through decoration-1',
    );

    return (
        <div className={cn('flex items-center gap-1', className)}>
            <button
                type="button"
                role="checkbox"
                aria-checked={done}
                aria-label={title}
                onClick={onToggle}
                className="group -ml-2 grid size-11 shrink-0 place-items-center rounded-full focus-ring"
            >
                <span className="grid size-6 place-items-center rounded-full border-2 border-check group-hover:border-primary group-aria-checked:border-primary group-aria-checked:bg-primary">
                    {done && (
                        <Check
                            className="size-4 text-primary-foreground"
                            strokeWidth={3}
                        />
                    )}
                </span>
            </button>
            {onOpen ? (
                <button
                    type="button"
                    onClick={onOpen}
                    className={cn(text, 'rounded-md focus-ring')}
                >
                    {title}
                </button>
            ) : (
                <span className={text}>{title}</span>
            )}
            {aside}
        </div>
    );
}
