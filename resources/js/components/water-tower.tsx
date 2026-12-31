/** The station's water tower. It fills as you drink. */
export default function WaterTower({ part }: { part: number }) {
    const high = Math.min(1, part) * 62;

    return (
        <svg viewBox="0 0 120 130" className="w-28 shrink-0" aria-hidden>
            <g stroke="var(--rail)" strokeWidth="4" strokeLinecap="round">
                <path d="M28 82L22 126M92 82L98 126M60 82V126" fill="none" />
                <path d="M26 100L96 118M94 100L24 118" strokeWidth="2" />
            </g>
            <clipPath id="tank">
                <rect x="16" y="20" width="88" height="62" rx="8" />
            </clipPath>
            <rect
                x="16"
                y="20"
                width="88"
                height="62"
                rx="8"
                fill="var(--track)"
            />
            <g clipPath="url(#tank)">
                <g
                    className="transition-transform duration-700 ease-out motion-reduce:transition-none"
                    style={{ transform: `translateY(${62 - high}px)` }}
                >
                    <path
                        d="M16 22q11-5 22 0t22 0 22 0 22 0V90H16Z"
                        fill="var(--person-1)"
                    />
                </g>
            </g>
            <path d="M10 21L60 4L110 21Z" fill="var(--roof)" />
            <path
                d="M104 74H112V92"
                fill="none"
                stroke="var(--rail)"
                strokeWidth="4"
                strokeLinecap="round"
            />
        </svg>
    );
}
