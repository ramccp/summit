/** Each digit is five dots wide and seven tall, one string per row. */
const DIGITS: Record<string, string[]> = {
    '0': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['01110', '10001', '00001', '00110', '00001', '10001', '01110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00010', '00100', '00100', '00100'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};

const COLUMNS = 23;

/** The year on a station lamp board: every dot is a lamp, the lit ones spell it. */
export default function DottedYear({
    year,
    className,
}: {
    year: string;
    className?: string;
}) {
    return (
        <svg
            viewBox={`0 0 ${COLUMNS} 7`}
            className={className}
            role="img"
            aria-label={year}
        >
            {Array.from({ length: COLUMNS * 7 }, (_, i) => {
                const x = i % COLUMNS;
                const y = Math.floor(i / COLUMNS);
                const lit =
                    x % 6 < 5 &&
                    DIGITS[year[Math.floor(x / 6)]]?.[y][x % 6] === '1';

                return (
                    <circle
                        key={i}
                        cx={x + 0.5}
                        cy={y + 0.5}
                        r={lit ? 0.4 : 0.2}
                        fill="currentColor"
                        opacity={lit ? 1 : 0.16}
                    />
                );
            })}
        </svg>
    );
}
