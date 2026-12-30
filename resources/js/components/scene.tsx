import { useEffect, useRef, useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';

type Point = [number, number];

/** The trail from camp to summit, as cubic curves: start, control, control, end. */
const TRAIL: [Point, Point, Point, Point][] = [
    [
        [640, 462],
        [720, 470],
        [850, 452],
        [862, 412],
    ],
    [
        [862, 412],
        [872, 374],
        [748, 380],
        [752, 336],
    ],
    [
        [752, 336],
        [756, 296],
        [858, 306],
        [850, 262],
    ],
    [
        [850, 262],
        [843, 226],
        [776, 236],
        [782, 194],
    ],
    [
        [782, 194],
        [786, 160],
        [826, 160],
        [812, 106],
    ],
];

const trailPath = TRAIL.map(
    ([a, b, c, d], i) =>
        `${i === 0 ? `M${a.join(' ')}` : ''}C${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`,
).join('');

/** Points at equal walking distance, so half the work is half the climb. */
const steps: Point[] = (() => {
    const raw: Point[] = TRAIL.flatMap(([a, b, c, d]) =>
        Array.from({ length: 40 }, (_, i): Point => {
            const t = i / 40;
            const u = 1 - t;
            const at = (k: 0 | 1) =>
                u ** 3 * a[k] +
                3 * u * u * t * b[k] +
                3 * u * t * t * c[k] +
                t ** 3 * d[k];

            return [at(0), at(1)];
        }),
    );
    raw.push([812, 106]);

    const lengths = [0];

    for (let i = 1; i < raw.length; i++) {
        lengths.push(
            lengths[i - 1] +
                Math.hypot(
                    raw[i][0] - raw[i - 1][0],
                    raw[i][1] - raw[i - 1][1],
                ),
        );
    }

    const total = lengths[lengths.length - 1];

    return Array.from({ length: 201 }, (_, i) => {
        const target = (i / 200) * total;
        const index = lengths.findIndex((length) => length >= target);

        return raw[Math.max(0, index)];
    });
})();

const along = (part: number): Point =>
    steps[Math.round(Math.min(1, Math.max(0, part)) * 200)];

/** Walks from the old position to the new one instead of jumping. */
function useWalk(target: number): number {
    const [position, setPosition] = useState(target);
    const current = useRef(target);

    useEffect(() => {
        const from = current.current;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        const duration = still.matches ? 1 : 900;
        const start = performance.now();
        let frame = requestAnimationFrame(function step(now) {
            const t = Math.min(1, Math.max(0, now - start) / duration);
            const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
            current.current = from + (target - from) * eased;
            setPosition(current.current);

            if (t < 1) {
                frame = requestAnimationFrame(step);
            }
        });

        return () => cancelAnimationFrame(frame);
    }, [target]);

    return position;
}

const Pine = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M-2.5 0h5v9h-5z" fill="var(--trunk)" />
        <path
            d="M0-54 13-30H7L18-12H9L22 3h-44L-9-12h-9L-7-30h-6Z"
            fill="var(--pine)"
        />
        <path d="M0-54 13-30H7L18-12H9L22 3H0Z" fill="#000" opacity=".13" />
    </g>
);

const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <path
        transform={`translate(${x} ${y}) scale(${s})`}
        d="M0 20h92c12 0 12-17-2-18C88-10 70-14 62-5 54-22 28-20 25-3 12-8 4 0 6 6-6 6-8 20 0 20Z"
        fill="var(--cloud)"
    />
);

const STARS: [number, number, number][] = [
    [60, 60, 1.5],
    [150, 118, 1],
    [240, 40, 1.2],
    [330, 90, 1],
    [420, 34, 1.6],
    [505, 120, 1],
    [570, 62, 1.3],
    [640, 150, 1],
    [690, 48, 1.4],
    [905, 74, 1.5],
    [960, 140, 1],
    [1040, 170, 1.2],
    [1110, 60, 1.4],
    [1170, 130, 1],
    [600, -60, 1.3],
    [700, -120, 1],
    [860, -40, 1.5],
    [930, -150, 1.2],
    [1010, -80, 1],
    [780, -180, 1.3],
];

function Backdrop() {
    return (
        <>
            <g className="scene-stars" fill="#fff">
                {STARS.map(([x, y, r]) => (
                    <circle key={x} cx={x} cy={y} r={r} />
                ))}
            </g>
            <circle
                className="scene-sun"
                r="34"
                fill="var(--sun)"
                style={{ transform: 'var(--sun-at)' }}
            />
            <Cloud x={560} y={92} s={0.8} />
            <Cloud x={960} y={196} s={1.1} />
            <Cloud x={120} y={196} s={0.7} />
            <path
                d="M0 330 90 258l70 46 98-104 84 88 70-52 96 92 88-68 100 60 130-96 96 78 90-108 120 118 98-72 70 40v220H0Z"
                fill="var(--ridge-far)"
            />
            <path
                d="M0 392 120 316l96 62 128-104 116 112 90-58 130 78 210-20 120-88 96 70 94-58v250H0Z"
                fill="var(--ridge-mid)"
            />
        </>
    );
}

const Ground = () => (
    <>
        <path
            d="M0 440c150-40 300-24 460-6s250-18 420-10 220-28 320-16v112H0Z"
            fill="var(--ground-1)"
        />
        <path
            d="M0 486c220-30 420 4 640-8s380-22 560 2v40H0Z"
            fill="var(--ground-2)"
        />
    </>
);

type Props = {
    /** How many things there are to do today, and how many are done. */
    total?: number;
    done?: number;
};

/** The day as a climb. Each flag on the trail is one real item from the day. */
export function MountainScene({ total = 0, done = 0 }: Props) {
    const mobile = useIsMobile();
    const position = useWalk(total === 0 ? 0 : done / total);
    const [x, y] = along(position);
    const flags = total > 1 && total <= 14 ? total - 1 : 0;
    const arrived = total > 0 && position > 0.995;

    return (
        <svg
            viewBox={mobile ? '530 -205 520 725' : '0 0 1200 520'}
            preserveAspectRatio="xMidYMax slice"
            // On wide screens the scene keeps its height and the range simply
            // continues to the left, so the summit is never cut off.
            className={
                mobile
                    ? 'absolute inset-0 size-full'
                    : 'absolute right-[min(0px,calc((100vw-1300px)*0.7))] bottom-0 aspect-[1200/520] h-full overflow-visible'
            }
            role="img"
            aria-label={
                total
                    ? `${done} of ${total} done on today's climb`
                    : 'A mountain with an empty trail'
            }
        >
            <g transform="scale(-1 1)">
                <Backdrop />
                <Ground />
            </g>
            <Backdrop />

            <path
                d="M548 470 640 336l34-24 40-84 36-26 60-100 34 50 44 88 42 26 58 104 90 100Z"
                fill="var(--peak-lit)"
            />
            <path
                d="m810 102 34 50 44 88 42 26 58 104 90 100H900l-34-92-34-66 16-58-30-62Z"
                fill="var(--peak-shade)"
            />
            <path
                d="m810 102 34 50 20 40-16-6-14 18-16-24-18 22-14-16-22 10 14-32Z"
                fill="var(--snow)"
            />
            <path
                d="m810 102 34 50 20 40-16-6-14 18-12-18Z"
                fill="var(--peak-shade)"
                opacity=".22"
            />

            <Ground />

            <path
                d={trailPath}
                fill="none"
                stroke="var(--peak-shade)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="0.1 9"
                opacity=".5"
            />
            <path
                d={trailPath}
                fill="none"
                stroke="var(--trail)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="0.1 9"
            />

            {Array.from({ length: flags }, (_, i) => {
                const part = (i + 1) / total;
                const [fx, fy] = along(part);
                const reached = position >= part - 0.004;

                return (
                    <g key={i} transform={`translate(${fx} ${fy})`}>
                        <path
                            d="M0 0v-20"
                            stroke="var(--pole)"
                            strokeWidth="1.6"
                        />
                        <path
                            d="M0-20h13l-4 4 4 4H0Z"
                            fill={reached ? 'var(--flag)' : 'var(--flag-idle)'}
                            style={{ transition: 'fill .3s' }}
                        />
                    </g>
                );
            })}

            <g transform="translate(812 104)">
                <path d="M0 0v-42" stroke="var(--pole)" strokeWidth="2" />
                <path
                    d="M0-42h28l-7 8 7 8H0Z"
                    fill={arrived ? 'var(--flag)' : 'var(--flag-idle)'}
                    style={{ transition: 'fill .3s' }}
                />
            </g>

            <g transform="translate(1010 398)">
                <path d="M-34 0 0-30 34 0v2h-68Z" fill="var(--roof)" />
                <path d="M-26 0h52v28h-52z" fill="var(--wall)" />
                <path d="M-6 8H6v20H-6z" fill="var(--roof)" />
                <path d="M11 7h9v9h-9z" fill="var(--window)" />
            </g>
            <Pine x={950} y={428} s={0.9} />
            <Pine x={1070} y={424} s={1.1} />
            <Pine x={1118} y={440} s={1.4} />
            <Pine x={590} y={446} s={0.8} />
            <Pine x={500} y={452} s={1.2} />
            <Pine x={440} y={446} s={0.8} />
            <Pine x={90} y={456} s={1.2} />
            <Pine x={150} y={462} s={0.8} />

            {/* Camp, where every day starts */}
            <g transform="translate(622 462)">
                <path d="M-24 8 0-22 24 8Z" fill="var(--tent)" />
                <path d="M-7 8 0-22 7 8Z" fill="var(--window)" />
            </g>

            {/* The climber */}
            <g transform={`translate(${x + 6} ${y})`}>
                <path
                    d="M-3-11-5 0M3-11 5 0"
                    stroke="var(--climber-dark)"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                />
                <rect
                    x="-12"
                    y="-27"
                    width="9"
                    height="15"
                    rx="3.5"
                    fill="var(--flag)"
                />
                <rect
                    x="-6"
                    y="-28"
                    width="12"
                    height="18"
                    rx="5"
                    fill="var(--climber)"
                />
                <circle cy="-34" r="5.6" fill="#a96f4d" />
                <path d="M-6-35a6 6 0 0 1 12 0Z" fill="var(--climber-dark)" />
                <path
                    d={arrived ? 'M4-24 12-36M-4-24-12-36' : 'm4-22 8 5'}
                    stroke="var(--climber)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                />
                {!arrived && (
                    <path
                        d="M12-22 14 0"
                        stroke="var(--pole)"
                        strokeWidth="1.5"
                    />
                )}
            </g>
        </svg>
    );
}

/** The same range, seen quietly from further away, for every other page. */
export function RidgeScene() {
    return (
        <svg
            viewBox="0 0 1200 520"
            preserveAspectRatio="xMidYMax slice"
            className="absolute inset-0 size-full"
            aria-hidden
        >
            <Backdrop />
            <path
                d="M0 440c150-40 300-24 460-6s250-18 420-10 220-28 320-16v112H0Z"
                fill="var(--ground-1)"
            />
            <Pine x={90} y={456} s={1.2} />
            <Pine x={150} y={462} s={0.8} />
            <Pine x={1070} y={436} s={1.1} />
            <Pine x={1118} y={450} s={1.4} />
            <path
                d="M0 486c220-30 420 4 640-8s380-22 560 2v40H0Z"
                fill="var(--ground-2)"
            />
        </svg>
    );
}
