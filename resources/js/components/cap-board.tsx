import type { GroupPerson } from '@/types';

/** Each member's own colour. Someone who has left is grey. */
export const personColor = (color: number | null) =>
    color === null ? 'var(--check)' : `var(--person-${color + 1})`;

const LAMPS = 100;

/** A hundred lamps, one for each hundredth of the cap, lit in the colour of whoever spent it. */
export default function CapBoard({
    people,
    cap,
    spent,
}: {
    people: GroupPerson[];
    cap: number;
    spent: number;
}) {
    // Past the cap, or without one, the whole board shows how the spending splits.
    const full = Math.max(cap, spent, 1);
    let sum = 0;
    const lamps: string[] = [];

    for (const person of people) {
        sum += person.spent;
        const until = Math.round((sum / full) * LAMPS);

        while (lamps.length < until) {
            lamps.push(personColor(person.color));
        }
    }

    return (
        <svg
            viewBox="0 0 200 50"
            className="w-full"
            role="img"
            aria-label={
                cap
                    ? `${Math.round((spent / cap) * 100)}% of the cap spent`
                    : 'How the spending splits'
            }
        >
            {Array.from({ length: LAMPS }, (_, i) => (
                <circle
                    key={i}
                    // Fills upwards column by column, like the day chart.
                    cx={Math.floor(i / 5) * 10 + 5}
                    cy={45 - (i % 5) * 10}
                    r={lamps[i] ? 4 : 1.8}
                    fill={lamps[i] ?? 'var(--track)'}
                />
            ))}
        </svg>
    );
}
