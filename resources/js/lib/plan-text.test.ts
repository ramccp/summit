import { expect, test } from 'vite-plus/test';
import { portion, readFood, readFoods } from '@/lib/foods';
import {
    gridToText,
    linesToGrid,
    readExercise,
    readPlan,
    writePlan,
} from '@/lib/plan-text';

const short = (text: string) =>
    readFoods(text).map((f) => [f.qty, f.unit, f.name, f.kcal]);

test('reads foods with their usual calories', () => {
    expect(short('2 idli, 1 cup sambar and coffee')).toEqual([
        [2, 'piece', 'Idli', 116],
        [1, 'cup', 'Sambar', 132],
        [1, 'cup', 'Coffee', 75],
    ]);
    expect(short('Paneer - 100 g; 1/2 cup rice')).toEqual([
        [100, 'g', 'Paneer', 290],
        [0.5, 'cup', 'Rice', 104],
    ]);
    expect(short('3 boiled eggs\nBanana 2 nos')).toEqual([
        [3, 'piece', 'Boiled eggs', 215],
        [2, 'piece', 'Banana', 196],
    ]);
    expect(short('40 g oats, 1 cup cornflakes')).toEqual([
        [40, 'g', 'Oats', 152],
        [1, 'cup', 'Cornflakes', 111],
    ]);
    expect(short('paneer')).toEqual([[100, 'g', 'Paneer', 290]]);
});

test('never guesses calories for a food it does not know', () => {
    expect(readFood('1 bowl paneer butter masala')?.kcal).toBeNull();
    expect(readFood('1 plate idli')?.kcal).toBeNull();
    const typed = readFood('1 bowl khichdi (1,300 kcal)');
    expect(readFood('1 bowl khichdi ~300 kcal, 9 g protein')).toMatchObject({
        name: 'Khichdi',
        kcal: 300,
        protein: 90,
    });
    expect(typed).toMatchObject({ name: 'Khichdi', kcal: 1300 });
});

test("a member's own calories win and scale", () => {
    const known = [
        { name: 'Idli', qty: 2, unit: 'piece', kcal: 150, protein: 50 },
    ];
    expect(readFood('4 idlis', known)).toMatchObject({
        kcal: 300,
        protein: 100,
    });
});

test('says portions properly', () => {
    expect(portion({ qty: 2, unit: 'glass' })).toBe('2 glasses');
    expect(portion({ qty: 2, unit: 'piece' })).toBe('2 pieces');
    expect(portion({ qty: 100, unit: 'g' })).toBe('100 g');
});

test('reads a diet plan by day and meal', () => {
    const plan = readPlan(
        'My diet, no sugar\nMonday\nBreakfast: 2 idli, sambar\nLunch - 1:00 pm\n• 2 roti\n• 1 cup dal\nEvening snack: 5 almonds\nTue - Thu\nDinner 2 roti\n',
        'diet',
        1,
    );
    expect(plan.map((l) => [l.weekday, l.slot, l.name])).toEqual([
        [1, 'breakfast', 'Idli'],
        [1, 'breakfast', 'Sambar'],
        [1, 'lunch', 'Roti'],
        [1, 'lunch', 'Dal'],
        [1, 'snack', 'Almonds'],
        [2, 'dinner', 'Roti'],
        [3, 'dinner', 'Roti'],
        [4, 'dinner', 'Roti'],
    ]);
});

test('reads exercises', () => {
    const read = (text: string) => {
        const e = readExercise(text);

        return [e?.name, e?.sets, e?.reps, e?.weight];
    };
    expect(read('1. Bench press 4x10 @ 62.5 kg')).toEqual([
        'Bench press',
        4,
        '10',
        62500,
    ]);
    expect(read('Squat - 3 sets of 8-12 reps')).toEqual([
        'Squat',
        3,
        '8-12',
        null,
    ]);
    expect(read('Plank 3 x 60 sec')).toEqual(['Plank', 3, '60 sec', null]);
    expect(read('Lat pulldown 3 sets 12 reps')).toEqual([
        'Lat pulldown',
        3,
        '12',
        null,
    ]);
});

test('reads a workout plan, counting Day 1 from the start date', () => {
    const text =
        'Day 1: Chest\nBench press 4x10\nDay 2 - Back\nDeadlift 3x5 100kg\nMon, Fri\nPlank 3 x 60 sec';
    const plan = readPlan(text, 'workout', 4);
    expect(plan.map((l) => [l.weekday, l.name])).toEqual([
        [4, 'Bench press'],
        [5, 'Deadlift'],
        [1, 'Plank'],
        [5, 'Plank'],
    ]);
});

test('a plan survives being written out and read again', () => {
    const diet = readPlan(
        'Breakfast: 2 idli, 1 glass milk\nMonday\nLunch: 1 bowl khichdi 300 kcal, 100 g paneer, thali',
        'diet',
        1,
    );
    expect(readPlan(writePlan(diet, 'diet'), 'diet', 3)).toEqual(diet);
    const gym = readPlan(
        'Mon\nBench press 4x10 60kg\nPlank 3 x 60 sec\nSquat 3 sets\nPush up 20 reps',
        'workout',
        1,
    );
    expect(gym).toHaveLength(4);
    expect(readPlan(writePlan(gym, 'workout'), 'workout', 3)).toEqual(gym);
});

test('reads tables in the usual layouts', () => {
    const rows = gridToText([
        ['Diet chart', '', '', ''],
        ['Day', 'Meal', 'Food', 'Quantity', 'Calories'],
        ['Monday', 'Breakfast', 'Idli', '3', '180'],
        ['', '', 'Sambar', '1 cup', ''],
        ['', 'Lunch', 'Rice', '1 cup', ''],
    ]);
    expect(
        readPlan(rows, 'diet', 1).map((l) => [
            l.weekday,
            l.slot,
            l.name,
            l.qty,
            l.kcal,
        ]),
    ).toEqual([
        [1, 'breakfast', 'Idli', 3, 180],
        [1, 'breakfast', 'Sambar', 1, 132],
        [1, 'lunch', 'Rice', 1, 208],
    ]);

    const wide = gridToText([
        ['Day', 'Breakfast', 'Lunch', 'Dinner'],
        ['Mon', '2 idli', '2 roti, dal', 'salad'],
        ['Tue', '1 dosa', '1 cup rice', '2 egg'],
    ]);
    expect(
        readPlan(wide, 'diet', 1).map((l) => [l.weekday, l.slot, l.name]),
    ).toEqual([
        [1, 'breakfast', 'Idli'],
        [1, 'lunch', 'Roti'],
        [1, 'lunch', 'Dal'],
        [1, 'dinner', 'Salad'],
        [2, 'breakfast', 'Dosa'],
        [2, 'lunch', 'Rice'],
        [2, 'dinner', 'Egg'],
    ]);

    const across = gridToText([
        ['Meal', 'Monday', 'Tuesday'],
        ['Breakfast', '2 idli', '1 dosa'],
        ['Dinner', '2 roti', 'salad'],
    ]);
    expect(
        readPlan(across, 'diet', 1).map((l) => [l.weekday, l.slot, l.name]),
    ).toEqual([
        [1, 'breakfast', 'Idli'],
        [2, 'breakfast', 'Dosa'],
        [1, 'dinner', 'Roti'],
        [2, 'dinner', 'Salad'],
    ]);

    const gym = gridToText([
        ['Day', 'Exercise', 'Sets', 'Reps', 'Weight (kg)'],
        ['Monday', 'Bench press', '4', '10', '60'],
        ['', 'Push up', '3', '15', ''],
    ]);
    expect(
        readPlan(gym, 'workout', 1).map((l) => [
            l.weekday,
            l.name,
            l.sets,
            l.reps,
            l.weight,
        ]),
    ).toEqual([
        [1, 'Bench press', 4, '10', 60000],
        [1, 'Push up', 3, '15', null],
    ]);
});

test('joins text that wrapped inside a printed table', () => {
    const at = (y: number, ...cells: [string, number][]) => ({
        y,
        high: 10,
        cells: cells.map(([text, x]) => ({
            text,
            x,
            end: x + text.length * 5,
        })),
    });
    const grid = linesToGrid([
        at(700, ['Diet chart', 10]),
        at(660, ['Day', 40], ['Breakfast', 160], ['Dinner', 320]),
        at(630, ['3 idli, 1 cup', 110]),
        at(624, ['Monday', 10], ['2 roti', 270]),
        at(618, ['sambar', 110]),
        at(612, ['1 cup dal', 270]),
        at(580, ['Tuesday', 10], ['a small salad', 270]),
    ]);
    expect(grid.slice(2)).toEqual([
        ['Monday', '3 idli, 1 cup sambar', '2 roti, 1 cup dal'],
        ['Tuesday', '', 'a small salad'],
    ]);
    expect(
        readPlan(gridToText(grid), 'diet', 1).map((l) => [
            l.weekday,
            l.slot,
            l.name,
        ]),
    ).toEqual([
        [1, 'breakfast', 'Idli'],
        [1, 'breakfast', 'Sambar'],
        [1, 'dinner', 'Roti'],
        [1, 'dinner', 'Dal'],
        [2, 'dinner', 'Small salad'],
    ]);
});
