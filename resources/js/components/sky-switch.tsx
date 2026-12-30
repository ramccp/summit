import { CloudSun, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { Appearance } from '@/hooks/use-appearance';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';

const options: { value: Appearance; label: string; icon: typeof Sun }[] = [
    { value: 'auto', label: 'Follow the time of day', icon: CloudSun },
    { value: 'dawn', label: 'Dawn', icon: Sunrise },
    { value: 'day', label: 'Day', icon: Sun },
    { value: 'dusk', label: 'Dusk', icon: Sunset },
    { value: 'night', label: 'Night (dark)', icon: Moon },
];

export default function SkySwitch({ className }: { className?: string }) {
    const { appearance, updateAppearance } = useAppearance();

    return (
        <div
            role="group"
            aria-label="Sky"
            className={cn('inline-flex rounded-full p-1 glass', className)}
        >
            {options.map(({ value, label, icon: Icon }) => (
                <button
                    key={value}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={appearance === value}
                    onClick={() => updateAppearance(value)}
                    className="grid size-9 place-items-center rounded-full text-muted-foreground focus-ring hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                    <Icon className="size-4.5" />
                </button>
            ))}
        </div>
    );
}
