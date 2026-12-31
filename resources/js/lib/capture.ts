import { addDays } from '@/lib/dates';
import type { Category } from '@/types';

export type Captured =
    | {
          kind: 'expense' | 'income';
          amount: string;
          note: string;
          category: Category | null;
          day: string;
      }
    | { kind: 'task'; title: string; day: string };

/** Everyday words, by the picture of the category they belong to. */
const WORDS: Record<string, string> = {
    food: 'tea coffee lunch dinner breakfast dosa idli biryani meals snacks juice hotel restaurant swiggy zomato pizza',
    basket: 'milk vegetables veg rice dal fruits eggs oil sugar bread grocery supermarket',
    bus: 'auto bus train metro cab taxi uber ola rapido ticket parking toll',
    fuel: 'petrol diesel fuel',
    bill: 'electricity current water recharge wifi internet broadband phone gas dth',
    health: 'medicine medicines doctor hospital pharmacy tablets clinic',
    shopping: 'clothes shirt shoes dress amazon flipkart',
    fun: 'movie cinema game netflix',
    education: 'book books course fees exam class',
    work: 'salary',
    savings: 'interest',
};

/** A number before one of these is a count, not money: "20 pages", "5 km". */
const COUNTED =
    /^(am|pm|km|kg|kms|mins?|minutes|hours?|hrs?|pages?|steps?|days?|weeks?|times|people)\b/i;
const NUMBER = String.raw`₹?\s*(\d[\d,]*(?:\.\d{1,2})?)`;
const FIRST = new RegExp(`^(\\+?)\\s*${NUMBER}(?:\\s+(.+))?$`);
const LAST = new RegExp(`^(\\+?)\\s*(.+?)\\s+${NUMBER}$`);

function guess(
    note: string,
    choices: Category[],
    remembered: Record<string, number>,
): Category | null {
    const text = note.toLowerCase().trim();
    const words = text.split(/\s+/);
    const byId = (id?: number) => choices.find((c) => c.id === id);

    if (!text) {
        return null;
    }

    return (
        // What they chose for the same words last time always wins.
        byId(remembered[text]) ??
        choices.find((c) => text.includes(c.name.toLowerCase())) ??
        choices.find((c) =>
            words.some((word) => WORDS[c.icon]?.split(' ').includes(word)),
        ) ??
        null
    );
}

/** Reads one typed line as money or as a task. Null when there is nothing to read. */
export function capture(
    line: string,
    categories: Category[],
    remembered: Record<string, number>,
    day: string,
    today: string,
): Captured | null {
    const text = line.trim();

    if (!text) {
        return null;
    }

    const yesterday = /\s+yesterday$/i.test(text);
    const plain = text.replace(/\s+(yesterday|today)$/i, '');
    const first = plain.match(FIRST);
    const last = plain.match(LAST);
    const found =
        first && !COUNTED.test(first[3] ?? '')
            ? { plus: first[1], amount: first[2], note: first[3] ?? '' }
            : last
              ? { plus: last[1], amount: last[3], note: last[2] }
              : null;

    if (found) {
        const kind = found.plus ? 'income' : 'expense';

        return {
            kind,
            amount: found.amount,
            note: found.note.trim(),
            category: guess(
                found.note,
                categories.filter((c) => c.kind === kind && !c.archived),
                remembered,
            ),
            // Money can only have moved today or earlier.
            day: yesterday ? addDays(today, -1) : day > today ? today : day,
        };
    }

    return task(text, day, today);
}

export function task(line: string, day: string, today: string): Captured {
    const text = line.trim();
    const when = text.match(/\s+(today|tomorrow)$/i)?.[1].toLowerCase();

    return {
        kind: 'task',
        title: when ? text.replace(/\s+\w+$/, '') : text,
        day: when ? addDays(today, when === 'tomorrow' ? 1 : 0) : day,
    };
}
