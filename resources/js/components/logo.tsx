export default function Logo({ className }: { className?: string }) {
    return (
        <span className={className}>
            <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
                <path d="M1 28 13 8l6 9 3-4 9 15Z" fill="var(--primary)" />
                <path d="m13 8 3.6 5.4-2.4 2-2.4-1.6-2.4 1.5Z" fill="#fff" />
                <path d="M13 8V1" stroke="currentColor" strokeWidth="1.4" />
                <path d="M13 1h7l-2 2.2L20 5.4h-7Z" fill="#f0a32f" />
            </svg>
            <span className="font-display text-xl">Summit</span>
        </span>
    );
}
