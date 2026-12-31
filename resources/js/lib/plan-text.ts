import { readFoods } from '@/lib/foods';
import type { PlanItem, Slot } from '@/types';

export type PlanLine = Omit<PlanItem, 'id'>;
export type PlanKind = 'diet' | 'workout';

export const WEEKDAYS = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
];

export const SLOTS: { key: Slot; label: string }[] = [
    { key: 'breakfast', label: 'Breakfast' },
    { key: 'lunch', label: 'Lunch' },
    { key: 'snack', label: 'Snacks' },
    { key: 'dinner', label: 'Dinner' },
];

const DAY = String.raw`(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?|day\s*[-#]?\s*\d{1,2}`;
const DAYS = new RegExp(
    String.raw`^(${DAY})\b((?:\s*(?:,|&|and|\/|-|–|to)\s*(?:${DAY})\b)*)[\s:.)–-]*`,
    'i',
);
const EVERY = /^(?:every\s*day|daily|all days)\b[\s:.–-]*/i;
const TIME = String.raw`(?:\s*[(@-]*\s*\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?(?:\s*(?:-|–|to)\s*\d{1,2}(?:[:.]\d{2})?)?\s*(?:am|pm)\)?)?`;
const MEALS: [Slot, RegExp][] = (
    [
        [
            'snack',
            'mid[ -]?morning(?: snacks?)?|(?:evening |morning |afternoon )?snacks?|(?:pre|post)[ -]?workout(?: meal)?|evening',
        ],
        ['breakfast', 'break ?fast|early morning|morning'],
        ['lunch', 'lunch|afternoon'],
        ['dinner', 'dinner|supper|night|bed ?time|before bed'],
    ] as const
).map(([slot, words]) => [
    slot,
    // The word must end the heading: "Evening:" or "Lunch 2 roti", not "Evening tea".
    new RegExp(
        String.raw`^(?:(?:${words})${TIME}\s*(?:[:\t–-]\s*|$)|(?:breakfast|lunch|dinner|snacks?)${TIME}\s+(?=\d))`,
        'i',
    ),
]);

function mealAt(line: string): { slot: Slot; rest: string } | null {
    for (const [slot, pattern] of MEALS) {
        const found = pattern.exec(line);

        if (found) {
            const word = found[0].toLowerCase();

            return {
                slot: word.startsWith('lunch')
                    ? 'lunch'
                    : word.startsWith('dinner')
                      ? 'dinner'
                      : word.startsWith('breakfast')
                        ? 'breakfast'
                        : slot,
                rest: line.slice(found[0].length),
            };
        }
    }

    return null;
}

/** "Day 1" is the weekday the plan starts on; names are what they say. */
function weekday(word: string, start: number): number {
    const number = /\d+/.exec(word);

    return number
        ? ((start - 1 + Number(number[0]) - 1) % 7) + 1
        : WEEKDAYS.findIndex((name) =>
              name.toLowerCase().startsWith(word.slice(0, 3).toLowerCase()),
          ) + 1;
}

function weekdays(first: string, others: string, start: number): number[] {
    const days = [weekday(first, start)];
    const more = new RegExp(String.raw`(,|&|and|\/|-|–|to)\s*(${DAY})\b`, 'gi');

    for (const [, join, word] of others.matchAll(more)) {
        const until = weekday(word, start);

        if (/^(-|–|to)$/i.test(join)) {
            while (days[days.length - 1] !== until) {
                days.push((days[days.length - 1] % 7) + 1);
            }
        } else {
            days.push(until);
        }
    }

    return [...new Set(days)];
}

/** "Bench press 4x10 60 kg", "Squat 3 sets of 8-12 reps", "Plank 3 x 60 sec". */
export function readExercise(text: string): PlanLine | null {
    let rest = text;
    let weight: number | null = null;
    let sets: number | null = null;
    let reps: string | null = null;

    rest = rest.replace(
        /[@(]?\s*(\d+(?:\.\d+)?)\s*(kgs?|lbs?)\b\)?/i,
        (_, value: string, unit: string) => {
            weight = Math.round(
                Number(value) * (/^l/i.test(unit) ? 453.592 : 1000),
            );

            return ' ';
        },
    );
    rest = rest.replace(
        /(\d{1,2})\s*(?:sets?\s*(?:of|x|×|,|-|\t)?|x|×|\*)\s*(\d+(?:\s*(?:-|–|to)\s*\d+)?\s*(?:secs?|seconds|mins?|minutes|s\b)?|failure|max|amrap)\s*(?:reps?\b)?/i,
        (_, first: string, second: string) => {
            sets = Number(first);
            reps = second.replace(/\s*(?:–|to)\s*/, '-').trim();

            return ' ';
        },
    );
    rest = rest.replace(/(\d{1,2})\s*sets?\b/i, (_, value: string) => {
        sets ??= Number(value);

        return ' ';
    });
    rest = rest.replace(
        /(\d+(?:\s*-\s*\d+)?)\s*(reps?|secs?|seconds|mins?|minutes)\b/i,
        (_, value: string, unit: string) => {
            reps ??= /^rep/i.test(unit) ? value : `${value} ${unit}`;

            return ' ';
        },
    );
    const name = rest
        .replace(/^\s*\d{1,2}[.)]\s+/, '')
        .replace(/^[\s•*·:,–-]+|[\s:;.,@()–-]+$/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, 120);

    if (!/\p{L}{2}/u.test(name)) {
        return null;
    }

    return {
        weekday: null,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        slot: null,
        qty: null,
        unit: null,
        kcal: null,
        protein: null,
        sets,
        reps,
        weight,
    };
}

/** Turns the plan's text into its lines. `starts` is the weekday it begins on. */
export function readPlan(
    text: string,
    kind: PlanKind,
    starts: number,
): PlanLine[] {
    const lines: PlanLine[] = [];
    let days: (number | null)[] = [null];
    let slot: Slot | null = null;

    for (const raw of text.split('\n')) {
        let line = raw.replace(/^[\s•*·–-]+/, '').trimEnd();
        const every = EVERY.exec(line);
        const named = every ? null : DAYS.exec(line);

        if (every) {
            days = [null];
            slot = null;
            line = line.slice(every[0].length);
        } else if (named) {
            days = weekdays(named[1], named[2], starts);
            slot = null;
            line = line.slice(named[0].length);
        }

        if (!line.trim()) {
            continue;
        }

        let found: PlanLine[] = [];

        if (kind === 'diet') {
            const meal = mealAt(line.trimStart());

            if (meal) {
                slot = meal.slot;
                line = meal.rest;
            }

            // Text above the first meal is a title or advice, not food.
            const at = slot;
            found = at
                ? readFoods(line).map((food) => ({
                      ...food,
                      weekday: null,
                      slot: at,
                      sets: null,
                      reps: null,
                      weight: null,
                  }))
                : [];
        } else {
            const exercise = readExercise(line);

            // "Monday: chest" names the day; an exercise says how much to do.
            if (exercise && (exercise.sets || exercise.reps)) {
                found = [exercise];
            }
        }

        days.forEach((day) =>
            found.forEach((item) => lines.push({ ...item, weekday: day })),
        );
    }

    return lines;
}

/** The plan as text again, for changing it later. */
export function writePlan(items: PlanLine[], kind: PlanKind): string {
    return [null, 1, 2, 3, 4, 5, 6, 7]
        .map((day) => {
            const own = items.filter((item) => item.weekday === day);

            if (!own.length) {
                return '';
            }

            const lines =
                kind === 'workout'
                    ? own.map((item) =>
                          [
                              item.name,
                              item.sets && item.reps
                                  ? `${item.sets} x ${item.reps}`
                                  : item.sets
                                    ? `${item.sets} sets`
                                    : item.reps &&
                                      (/[a-z]/i.test(item.reps)
                                          ? item.reps
                                          : `${item.reps} reps`),
                              item.weight && `${item.weight / 1000} kg`,
                          ]
                              .filter(Boolean)
                              .join(' '),
                      )
                    : SLOTS.flatMap(({ key, label }) => {
                          const meal = own.filter((item) => item.slot === key);

                          return meal.length
                              ? [
                                    `${label}:`,
                                    ...meal.map((item) =>
                                        [
                                            item.qty,
                                            item.unit,
                                            item.name,
                                            item.kcal !== null &&
                                                `${item.kcal} kcal`,
                                            item.protein !== null &&
                                                `${item.protein / 10} g protein`,
                                        ]
                                            .filter(
                                                (part) =>
                                                    part !== null &&
                                                    part !== false,
                                            )
                                            .join(' '),
                                    ),
                                ]
                              : [];
                      });

            return [day ? WEEKDAYS[day - 1] : 'Every day', ...lines].join('\n');
        })
        .filter(Boolean)
        .join('\n\n');
}

const HEADERS: [string, RegExp][] = [
    ['day', /^(week ?)?days?$/i],
    ['slot', /^(meals?|meal (time|type)|time|timing)$/i],
    [
        'name',
        /^(foods?|food items?|items?|menu|dish|what to eat|exercises?|workouts?|movement)$/i,
    ],
    ['qty', /^(qty|quantity|portion|serving|amount)$/i],
    ['kcal', /^(k?cals?|calories)( ?\(.*\))?$/i],
    ['protein', /^protein( ?\(.*\))?$/i],
    ['sets', /^sets?$/i],
    ['reps', /^rep(s|etitions)?( ?\/.*)?$/i],
    ['weight', /^(weight|load)( ?\(.*\))?$/i],
];

function role(cell: string): string | null {
    const text = cell.trim();
    const header = HEADERS.find(([, pattern]) => pattern.test(text));

    if (header) {
        return header[0];
    }

    const meal = text && mealAt(text);

    if (meal && !meal.rest) {
        return `meal:${text}`;
    }

    return DAYS.exec(text)?.[0].length === text.length && text
        ? `day:${text}`
        : null;
}

/** A heading row is nothing but headings, give or take one. */
function isHeading(cells: string[]): boolean {
    const known = cells.filter((cell) => role(cell)).length;

    return known >= 2 && known >= cells.filter(Boolean).length - 1;
}

export type PageLine = {
    y: number;
    high: number;
    cells: { text: string; x: number; end: number }[];
};

/**
 * Lines of a printed page, as table rows. Under a heading row each piece of
 * text goes to the column it stands in, and lines that wrapped inside a cell
 * are joined again. Page coordinates count upwards.
 */
export function linesToGrid(lines: PageLine[]): string[][] {
    const grid: string[][] = [];
    let columns: PageLine['cells'] | null = null;
    let row: PageLine[] = [];
    const column = (cell: PageLine['cells'][number]) => {
        const away = columns!.map((head) =>
            Math.min(
                Math.abs(cell.x - head.x),
                Math.abs(cell.x + cell.end - head.x - head.end) / 2,
            ),
        );

        return away.indexOf(Math.min(...away));
    };
    const place = (group: PageLine[]) => {
        const cells = columns!.map(() => '');

        group.forEach((line) =>
            line.cells.forEach((cell) => {
                const i = column(cell);
                const before = cells[i];
                // A new line that opens with a number is the next thing in the list.
                const join = !before
                    ? ''
                    : /^\d/.test(cell.text) && !/[,;+&]$/.test(before)
                      ? ', '
                      : ' ';
                cells[i] = before + join + cell.text.trim();
            }),
        );
        grid.push(cells);
    };
    const finish = () => {
        const firsts = row.filter((line) =>
            line.cells.some((cell) => column(cell) === 0),
        ).length;

        if (firsts > 1) {
            // Rows packed as closely as wrapped text: take them line by line.
            row.forEach((line) => place([line]));
        } else if (row.length) {
            place(row);
        }

        row = [];
    };

    for (const line of lines) {
        const texts = line.cells.map((cell) => cell.text.trim());

        if (isHeading(texts)) {
            finish();
            columns = line.cells;
            grid.push(texts);
        } else if (!columns) {
            grid.push(texts);
        } else {
            const last = row[row.length - 1];

            // A clear gap, or the top of the next page, starts a new row.
            if (
                last &&
                (last.y - line.y > line.high * 1.9 || line.y > last.y)
            ) {
                finish();
            }

            row.push(line);
        }
    }

    finish();

    return grid;
}

/** A sheet or a table from a PDF, as plan text. Knows the usual column layouts. */
export function gridToText(grid: string[][]): string {
    const out: string[] = [];
    let roles: (string | null)[] | null = null;
    let day = '';
    let slot = '';

    for (const row of grid) {
        const cells = row.map((cell) => cell.replace(/\s+/g, ' ').trim());
        const found = cells.map(role);

        if (isHeading(cells)) {
            roles = found;
            day = '';
            slot = '';
            continue;
        }

        if (!roles) {
            out.push(cells.filter(Boolean).join('\t'));
            continue;
        }

        const at = (name: string) => cells[roles!.indexOf(name)] || '';

        if (at('day') && at('day') !== day) {
            day = at('day');
            slot = '';
            out.push(day);
        }

        if (at('slot') && at('slot') !== slot) {
            slot = at('slot');
            out.push(`${slot}:`);
        }

        if (at('name')) {
            const sets = at('sets');
            const reps = at('reps');
            out.push(
                [
                    at('qty'),
                    at('name'),
                    sets && reps ? `${sets} x ${reps}` : sets && `${sets} sets`,
                    !sets && reps && `${reps} reps`,
                    at('weight') &&
                        (/^[\d.]+$/.test(at('weight'))
                            ? `${at('weight')} kg`
                            : at('weight')),
                    at('kcal') && `${parseFloat(at('kcal'))} kcal`,
                    at('protein') && `${parseFloat(at('protein'))} g protein`,
                ]
                    .filter(Boolean)
                    .join(' '),
            );
        }

        roles.forEach((name, i) => {
            const cell = cells[i];

            if (!cell || !name?.includes(':')) {
                return;
            }

            const title = name.slice(name.indexOf(':') + 1);
            // Days across the top: each cell needs its meal said again.
            out.push(
                ...(name.startsWith('meal:')
                    ? [`${title}: ${cell}`]
                    : [title, slot ? `${slot}: ${cell}` : cell]),
            );
        });
    }

    return out.join('\n');
}
