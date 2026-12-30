/** Calendar days travel as YYYY-MM-DD. These never touch the browser's timezone. */
const parse = (day: string) => new Date(`${day}T00:00:00Z`);

export function addDays(day: string, count: number): string {
    const date = parse(day);
    date.setUTCDate(date.getUTCDate() + count);

    return date.toISOString().slice(0, 10);
}

export function formatDay(
    day: string,
    options: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    },
): string {
    return new Intl.DateTimeFormat('en-IN', {
        ...options,
        timeZone: 'UTC',
    }).format(parse(day));
}

export function dueLabel(day: string, today: string): string {
    if (day === today) {
        return 'Today';
    }

    if (day === addDays(today, 1)) {
        return 'Tomorrow';
    }

    if (day === addDays(today, -1)) {
        return 'Yesterday';
    }

    return formatDay(day, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    });
}
