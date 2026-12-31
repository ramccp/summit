export default function Logo({ className }: { className?: string }) {
    return (
        <span className={className}>
            <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
                <path
                    d="M0 29c8-1 9-13 17-13s8 10 15 13Z"
                    fill="var(--primary)"
                />
                <path d="M17 17V8" stroke="currentColor" strokeWidth="1.6" />
                <circle cx="17" cy="7" r="6.5" fill="#ffc247" opacity=".35" />
                <circle cx="17" cy="7" r="3.4" fill="#ffc247" />
            </svg>
            <span className="font-display text-xl">Summit</span>
        </span>
    );
}
