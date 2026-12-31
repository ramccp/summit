import { useState } from 'react';
import type { ReactNode } from 'react';
import { addDays, formatDay } from '@/lib/dates';

type Point = { day: string; value: number };

const HIGH = 140;
const label = (day: string) =>
    formatDay(day, { day: 'numeric', month: 'short' });

/**
 * One measure over time. Totals such as steps are bars from zero; a level such
 * as body weight is a line on its own range. A year of bars is shown by week.
 */
export default function Trend({
    title,
    points,
    from,
    days,
    kind,
    say,
    target,
    empty,
    children,
}: {
    title: string;
    points: Point[];
    from: string;
    days: number;
    kind: 'bars' | 'line';
    say: (value: number) => string;
    target?: number | null;
    empty: string;
    children?: ReactNode;
}) {
    const [over, setOver] = useState<number | null>(null);
    const span = kind === 'bars' && days > 90 ? 7 : 1;
    const values = new Map(points.map((point) => [point.day, point.value]));
    const slots = Array.from({ length: Math.ceil(days / span) }, (_, i) => {
        const day = addDays(from, i * span);
        const found = Array.from({ length: span }, (_, n) =>
            values.get(addDays(day, n)),
        ).filter((value) => value !== undefined);

        return {
            day,
            value: found.length
                ? found.reduce((sum, value) => sum + value, 0) / found.length
                : null,
        };
    });
    const all = [
        ...points.map((point) => point.value),
        ...(target ? [target] : []),
    ];
    const top = Math.max(...all, 1);
    const low = kind === 'line' ? Math.min(...all) : 0;
    const room = kind === 'line' ? Math.max((top - low) * 0.15, 500) : 0;
    const min = Math.max(0, low - room);
    const max = kind === 'line' ? top + room : top * 1.05;
    const y = (value: number) => HIGH - ((value - min) / (max - min)) * HIGH;
    const x = (i: number) => ((i + 0.5) / slots.length) * 100;
    const drawn = slots.flatMap((slot, i) =>
        slot.value === null ? [] : [{ ...slot, value: slot.value, i }],
    );
    const last = points[points.length - 1];
    const read = over === null ? null : drawn.find((slot) => slot.i === over);
    const average =
        points.reduce((sum, point) => sum + point.value, 0) / points.length;

    return (
        <section className="min-w-0 rounded-3xl p-5 glass md:px-6">
            <h2 className="font-display text-lg">{title}</h2>
            {children}
            {points.length === 0 ? (
                <p className="py-1 text-muted-foreground">{empty}</p>
            ) : (
                <>
                    <p className="min-h-6">
                        {read ? (
                            <>
                                <span className="font-medium">
                                    {say(read.value)}
                                </span>{' '}
                                <span className="text-muted-foreground">
                                    {span > 1
                                        ? `a day, week of ${label(read.day)}`
                                        : label(read.day)}
                                </span>
                            </>
                        ) : kind === 'line' ? (
                            <>
                                <span className="font-medium">
                                    {say(last.value)}
                                </span>{' '}
                                <span className="text-muted-foreground">
                                    {points.length > 1 &&
                                        (last.value === points[0].value
                                            ? `same as ${label(points[0].day)}`
                                            : `${last.value < points[0].value ? 'down' : 'up'} ${say(Math.abs(last.value - points[0].value))} since ${label(points[0].day)}`)}
                                </span>
                            </>
                        ) : (
                            <>
                                <span className="font-medium">
                                    {say(average)}
                                </span>{' '}
                                <span className="text-muted-foreground">
                                    a day on average, over {points.length}{' '}
                                    {points.length === 1 ? 'day' : 'days'}
                                </span>
                            </>
                        )}
                    </p>
                    <div
                        className="relative mt-3 touch-pan-y"
                        style={{ height: HIGH }}
                        onPointerLeave={() => setOver(null)}
                        onPointerMove={(event) => {
                            const box =
                                event.currentTarget.getBoundingClientRect();
                            const at =
                                ((event.clientX - box.left) / box.width) *
                                    slots.length -
                                0.5;
                            // Snap to the nearest day that has a value.
                            setOver(
                                drawn.reduce((best, slot) =>
                                    Math.abs(slot.i - at) <
                                    Math.abs(best.i - at)
                                        ? slot
                                        : best,
                                ).i,
                            );
                        }}
                    >
                        <svg
                            viewBox={`0 0 100 ${HIGH}`}
                            preserveAspectRatio="none"
                            className="absolute inset-0 size-full overflow-visible"
                            aria-hidden
                        >
                            <path
                                d={`M0 ${HIGH}H100`}
                                stroke="var(--track)"
                                vectorEffect="non-scaling-stroke"
                            />
                            {kind === 'line' && (
                                <path
                                    d={drawn
                                        .map(
                                            (slot, n) =>
                                                `${n ? 'L' : 'M'}${x(slot.i)} ${y(slot.value)}`,
                                        )
                                        .join('')}
                                    fill="none"
                                    stroke="var(--primary)"
                                    strokeWidth="2"
                                    strokeLinejoin="round"
                                    vectorEffect="non-scaling-stroke"
                                />
                            )}
                        </svg>
                        {drawn.map((slot) =>
                            kind === 'bars' ? (
                                <span
                                    key={slot.day}
                                    aria-hidden
                                    className={`absolute bottom-0 rounded-t-[3px] bg-primary ${over !== null && over !== slot.i ? 'opacity-45' : ''}`}
                                    style={{
                                        left: `calc(${(slot.i / slots.length) * 100}% + 1px)`,
                                        width: `max(1px, min(20px, ${100 / slots.length}% - 2px))`,
                                        height: Math.max(
                                            2,
                                            HIGH - y(slot.value),
                                        ),
                                    }}
                                />
                            ) : over === slot.i ||
                              drawn.length === 1 ||
                              (days <= 90 && drawn.length < 40) ? (
                                <span
                                    key={slot.day}
                                    aria-hidden
                                    className="absolute size-2 -translate-1/2 rounded-full bg-primary ring-2 ring-card"
                                    style={{
                                        left: `${x(slot.i)}%`,
                                        top: y(slot.value),
                                        scale: over === slot.i ? '1.5' : '1',
                                    }}
                                />
                            ) : null,
                        )}
                        {target && (
                            <span
                                aria-hidden
                                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-check"
                                style={{ top: y(target) }}
                            />
                        )}
                    </div>
                    <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
                        <span>{label(from)}</span>
                        {target && (
                            <span>Dashed line: {say(target)} target</span>
                        )}
                        <span>{label(addDays(from, days - 1))}</span>
                    </div>
                    <details className="mt-2 text-sm">
                        <summary className="w-fit cursor-pointer rounded text-muted-foreground focus-ring">
                            Show the numbers
                        </summary>
                        <table className="mt-2 w-full">
                            <tbody>
                                {[...points].reverse().map((point) => (
                                    <tr key={point.day}>
                                        <th
                                            scope="row"
                                            className="py-0.5 text-left font-normal text-muted-foreground"
                                        >
                                            {label(point.day)}
                                        </th>
                                        <td className="text-right tabular-nums">
                                            {say(point.value)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                </>
            )}
        </section>
    );
}
