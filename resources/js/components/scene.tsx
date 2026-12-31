import { useEffect, useRef, useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';

type Point = [number, number];

/** The railway up the hill, as cubic curves: start, control, control, end. */
const TRACK: [Point, Point, Point, Point][] = [
    [
        [390, 468],
        [450, 468],
        [500, 468],
        [545, 461],
    ],
    [
        [545, 461],
        [610, 451],
        [660, 430],
        [710, 405],
    ],
    [
        [710, 405],
        [760, 380],
        [800, 352],
        [850, 330],
    ],
    [
        [850, 330],
        [900, 308],
        [945, 262],
        [1000, 240],
    ],
];

const curve = TRACK.map(
    ([a, b, c, d], i) =>
        `${i === 0 ? `M${a.join(' ')}` : ''}C${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`,
).join('');

/** Points at equal walking distance, so half the work is half the climb. */
const { steps, length } = (() => {
    const raw: Point[] = TRACK.flatMap(([a, b, c, d]) =>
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
    raw.push([1000, 240]);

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

    return {
        length: total,
        steps: Array.from({ length: 401 }, (_, i) => {
            const target = (i / 400) * total;
            const index = lengths.findIndex((at) => at >= target);

            return raw[index === -1 ? raw.length - 1 : index];
        }),
    };
})();

const at = (distance: number): Point =>
    steps[Math.round(Math.min(1, Math.max(0, distance / length)) * 400)];

/** Track the train already stands on before the first lamp. */
const LEAD = 215;

const along = (part: number): number => LEAD + part * (length - LEAD);

/** Where a coach sits, and how far it tips with the slope. */
function pose(distance: number): string {
    const [x1, y1] = at(distance - 14);
    const [x2, y2] = at(distance + 14);
    const [x, y] = at(distance);

    return `translate(${x} ${y}) rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI})`;
}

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

/** Silver oaks, the tall thin shade trees that stand in tea gardens. */
const Oak = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M0 4v-62" stroke="var(--trunk)" strokeWidth="2.6" />
        <g fill="var(--leaf)">
            <ellipse cx="0" cy="-62" rx="8" ry="13" />
            <ellipse cx="-6" cy="-46" rx="8" ry="9" />
            <ellipse cx="7" cy="-38" rx="9" ry="8" />
            <ellipse cx="-4" cy="-28" rx="7" ry="6" />
        </g>
    </g>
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

const Mist = ({ y, part }: { y: number; part: number }) => (
    <path
        d={`M0 ${y}c140 0 260-18 420-6s250-26 420-6 220 18 360-4v46c-160 20-280-10-440 4s-260 20-420 2-220 6-340 6Z`}
        fill="var(--mist)"
        opacity={part}
    />
);

/** Blue hills fading into the distance, with mist lying between them. */
function Backdrop({ sun = true }: { sun?: boolean }) {
    return (
        <>
            <g className="scene-stars" fill="#fff">
                {STARS.map(([x, y, r]) => (
                    <circle key={x} cx={x} cy={y} r={r} />
                ))}
            </g>
            {sun && (
                <circle
                    className="scene-sun"
                    r="38"
                    fill="var(--sun)"
                    style={{ transform: 'var(--sun-at)' }}
                />
            )}
            <path
                d="M0 300c90 0 130-78 220-74s120 62 210 46 130-118 240-122 150 92 230 96 120-54 190-50 70 30 110 34v290H0Z"
                fill="var(--ridge-far)"
            />
            <Mist y={286} part={0.55} />
            <path
                d="M0 366c80 0 140-62 230-56s130 58 220 50 130-72 220-76 140 40 230 34 180-46 300-18v220H0Z"
                fill="var(--ridge-mid)"
            />
            <Mist y={362} part={0.45} />
            <path
                d="M0 420c110 0 210-54 330-14s210 30 330 6 220-62 330-46 150 30 210 26v128H0Z"
                fill="var(--hill-back)"
            />
        </>
    );
}

/** Tea bushes planted along the slope: rows of dots that follow the hill. */
function TeaRows({
    id,
    hill,
    row,
    rows,
}: {
    id: string;
    hill: string;
    row: string;
    rows: number;
}) {
    return (
        <>
            <clipPath id={id}>
                <path d={hill} />
            </clipPath>
            <path d={hill} fill="var(--hill)" />
            <g
                clipPath={`url(#${id})`}
                fill="none"
                stroke="var(--bush)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="0.1 10"
            >
                {Array.from({ length: rows }, (_, i) => (
                    <path
                        key={i}
                        d={row}
                        transform={`translate(${(i % 2) * 5} ${22 + i * 14})`}
                    />
                ))}
            </g>
        </>
    );
}

const LOW_ROW =
    'M-60 474h450c60 0 110 0 155-7 65-10 115-31 165-56 26-13 52-27 78-41';
const HIGH_ROW =
    'M770 372c30-16 54-28 80-40 50-22 95-68 150-90 62-22 130 4 230 66';
const LOW_HILL =
    'M0 474h390c60 0 110 0 155-7 65-10 115-31 165-56 22-6 34 60 74 109v20H0Z';
const HIGH_HILL =
    'M790 530c22-70 34-186 60-196 50-22 95-68 150-90 62-22 130 4 210 58v228Z';

/** The front slope, which runs into the page itself. */
const Ground = () => (
    <>
        <path
            d="M0 486c150-18 300-4 470-2s240-18 400-10 230-20 350-6v130H0Z"
            fill="var(--ground-1)"
        />
        <path
            d="M0 506c220-16 420 2 640-6s380-12 580 0v110H0Z"
            fill="var(--ground-2)"
        />
    </>
);

/** Stone arches across the valley between the two hills. */
const viaduct = (() => {
    const bays = [714, 744, 774, 804, 834];
    const deck = (x: number) => 405 - ((x - 710) / 140) * 75;

    return `M700 ${deck(700)}L862 ${deck(862)}V520H700Z${bays
        .map((x) => `M${x} 521V${deck(x + 11) + 28}a11 11 0 0 1 22 0V521Z`)
        .join('')}`;
})();

const Coach = ({ transform }: { transform: string }) => (
    <g transform={transform}>
        <circle cx="-10" cy="-3" r="3" fill="var(--wheel)" />
        <circle cx="10" cy="-3" r="3" fill="var(--wheel)" />
        <rect
            x="-17"
            y="-22"
            width="34"
            height="17"
            rx="2.5"
            fill="var(--train)"
        />
        <path d="M-17-10h34v2.6h-34z" fill="var(--train-band)" />
        <path
            d="M-13-18h6v6h-6zM-3-18h6v6h-6zM7-18h6v6H7z"
            fill="var(--window)"
        />
        <path d="M-18.5-22h37v-2.6h-37z" fill="var(--roof)" />
    </g>
);

const Engine = ({ transform }: { transform: string }) => (
    <g transform={transform}>
        <circle cx="-9" cy="-3.5" r="3.5" fill="var(--wheel)" />
        <circle cx="1" cy="-3.5" r="3.5" fill="var(--wheel)" />
        <circle cx="11" cy="-3.5" r="3.5" fill="var(--wheel)" />
        <path d="M-17-27h14v7h15a5 5 0 0 1 5 5v9h-34Z" fill="var(--train)" />
        <path d="M-17-10h34v2.6h-34z" fill="var(--train-band)" />
        <path d="M-13-23h7v7h-7z" fill="var(--window)" />
        <path d="M-19-27h18v-2.6h-18z" fill="var(--roof)" />
        <path d="M6-20v-8h5v8Z" fill="var(--roof)" />
        <circle cx="17" cy="-13" r="2.5" fill="var(--lamp)" />
        <g fill="var(--steam)">
            <circle cx="4" cy="-35" r="4" />
            <circle cx="-5" cy="-42" r="5.5" />
            <circle cx="-17" cy="-47" r="7" />
        </g>
    </g>
);

/** The same train on level track, for the menu. */
export const SmallTrain = () => (
    <svg viewBox="-60 -34 82 34" className="w-full">
        <Coach transform="translate(-40 0)" />
        <Engine transform="translate(0 0)" />
    </svg>
);

type Props = {
    /** How many things there are to do today, and how many are done. */
    total?: number;
    done?: number;
};

/** The day as a ride up the hill. Each lamp beside the track is one real item. */
export function HillScene({ total = 0, done = 0 }: Props) {
    const mobile = useIsMobile();
    const position = useWalk(total === 0 ? 0 : done / total);
    const train = along(position);
    const lamps = total > 0 && total <= 14 ? total : 0;

    return (
        <svg
            viewBox={mobile ? '552 -205 520 725' : '0 0 1200 520'}
            preserveAspectRatio="xMidYMax slice"
            // The scene keeps its height and right edge; on wide screens the hills
            // simply continue to the left, so the station is never cut off.
            className={
                mobile
                    ? 'absolute inset-0 size-full'
                    : 'absolute right-0 bottom-0 aspect-[1200/520] h-full overflow-visible'
            }
            role="img"
            aria-label={
                total
                    ? `A hill train, ${done} of ${total} stops up the hill`
                    : 'A hill train waiting at the bottom of the hill'
            }
        >
            {/* The same hills mirrored, for screens wider than the picture */}
            <g transform="scale(-1 1)">
                <Backdrop />
                <path d="M-10 474h1210v130H0Z" fill="var(--hill)" />
                <Ground />
            </g>
            <Backdrop />
            <g className="scene-birds" stroke="var(--bird)" fill="none">
                <path d="M596 176q7-7 12 0 6-7 12 0M634 156q5-5 9 0 5-5 9 0M646 186q5-5 9 0 5-5 9 0" />
            </g>

            <path d={viaduct} fill="var(--stone)" fillRule="evenodd" />
            <TeaRows id="low-hill" hill={LOW_HILL} row={LOW_ROW} rows={9} />
            <TeaRows id="high-hill" hill={HIGH_HILL} row={HIGH_ROW} rows={22} />

            <Oak x={1108} y={262} s={0.95} />
            <Oak x={1140} y={282} s={0.75} />
            <Oak x={934} y={350} s={0.6} />
            <Oak x={596} y={476} s={0.7} />
            <Oak x={70} y={480} s={0.9} />
            <Oak x={104} y={482} s={0.65} />

            {/* The station at the top */}
            <g transform="translate(1032 238)">
                <path d="M-26-24h52v26h-52z" fill="var(--wall)" />
                <path d="M-34-22-22-42h44l12 20Z" fill="var(--roof)" />
                <path d="M-5-16H5V2H-5z" fill="var(--roof)" />
                <path d="M-20-16h9v9h-9zM11-16h9v9h-9z" fill="var(--window)" />
            </g>

            {Array.from({ length: lamps }, (_, i) => {
                const part = (i + 1) / total;
                const [x, y] = at(along(part));
                const lit = position >= part - 0.004;

                return (
                    <g key={i} transform={`translate(${x} ${y})`}>
                        <path
                            d="M0 0v-38"
                            stroke="var(--pole)"
                            strokeWidth="1.8"
                        />
                        <circle
                            cy="-41"
                            r="15"
                            fill="var(--lamp)"
                            opacity={lit ? 0.32 : 0}
                            style={{ transition: 'opacity .4s' }}
                        />
                        <circle
                            cy="-41"
                            r="5"
                            fill={lit ? 'var(--lamp)' : 'var(--lamp-off)'}
                            stroke="var(--pole)"
                            strokeWidth="1.2"
                            style={{ transition: 'fill .3s' }}
                        />
                    </g>
                );
            })}

            <path
                d={`M-2400 468H390${curve.slice(curve.indexOf('C'))}`}
                fill="none"
                stroke="var(--rail)"
                strokeWidth="3"
            />
            <path
                d={`M-2400 471H390${curve.slice(curve.indexOf('C'))}`}
                fill="none"
                stroke="var(--rail)"
                strokeWidth="6"
                strokeDasharray="2 6"
            />
            <Coach transform={pose(train - 76)} />
            <Coach transform={pose(train - 38)} />
            <Engine transform={pose(train)} />
            <Ground />
        </svg>
    );
}

/** The same hills, seen quietly from further away, for every other page. */
export function RidgeScene() {
    return (
        <svg
            viewBox="0 0 1200 520"
            preserveAspectRatio="xMidYMax slice"
            className="absolute inset-0 size-full"
            aria-hidden
        >
            <Backdrop sun={false} />
            <path
                d="M0 452c150-30 300-14 460-6s250-14 420-10 220-24 320-12v96H0Z"
                fill="var(--hill)"
            />
            <Oak x={90} y={460} s={0.8} />
            <Oak x={1090} y={442} s={0.9} />
            <Oak x={1124} y={444} s={0.65} />
            <path
                d="M0 492c220-24 420 4 640-6s380-18 560 0v40H0Z"
                fill="var(--ground-2)"
            />
        </svg>
    );
}
