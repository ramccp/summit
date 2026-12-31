import type { Food } from '@/types';

/**
 * Typical values for everyday food: names, usual unit, grams in that unit,
 * then calories and grams of protein in 100 g. Home cooking varies, so these
 * are estimates, and the calories a member types always win over them.
 */
const TABLE: [string, string, number, number, number][] = [
    ['idli|idly', 'piece', 40, 145, 4.8],
    ['dosa|plain dosa', 'piece', 90, 185, 4.2],
    ['masala dosa', 'piece', 180, 170, 3.3],
    ['uttapam|uthappam', 'piece', 120, 175, 4.5],
    ['vada|medu vada', 'piece', 45, 290, 8],
    ['poori|puri', 'piece', 25, 400, 7],
    ['chapati|chapathi|roti|phulka|pulka', 'piece', 40, 264, 8.5],
    ['paratha|parota', 'piece', 80, 300, 6.5],
    ['naan', 'piece', 90, 290, 8.7],
    ['rice|white rice', 'cup', 160, 130, 2.7],
    ['brown rice', 'cup', 195, 123, 2.7],
    ['biryani|chicken biryani', 'cup', 200, 160, 8],
    ['veg biryani|vegetable biryani', 'cup', 200, 140, 3.2],
    ['pulao', 'cup', 160, 150, 3],
    ['curd rice', 'cup', 200, 105, 3.2],
    ['lemon rice|pulihora', 'cup', 160, 170, 3],
    ['fried rice', 'cup', 160, 165, 4],
    ['upma', 'cup', 200, 125, 3.3],
    ['poha', 'cup', 150, 130, 2.6],
    ['pongal', 'cup', 200, 150, 4.5],
    ['oats', 'g', 1, 380, 13],
    ['cornflakes|corn flakes', 'cup', 30, 370, 7.5],
    ['bread|brown bread|toast', 'slice', 28, 265, 9],
    ['sambar', 'cup', 240, 55, 2.5],
    ['rasam', 'cup', 240, 20, 0.8],
    ['dal|daal|pappu', 'cup', 200, 100, 5.5],
    ['rajma', 'cup', 200, 125, 6.5],
    ['chole|chana masala', 'cup', 200, 140, 6.5],
    ['chutney|coconut chutney', 'tbsp', 15, 200, 3],
    ['curd|yogurt|yoghurt', 'cup', 200, 61, 3.4],
    ['buttermilk|chaas', 'glass', 200, 20, 1],
    ['lassi', 'glass', 250, 75, 2.6],
    ['milk', 'glass', 250, 62, 3.3],
    ['coffee', 'cup', 150, 50, 1.7],
    ['tea|chai', 'cup', 150, 40, 1.2],
    ['black coffee|green tea', 'cup', 150, 1, 0.1],
    ['sugar', 'tsp', 4, 387, 0],
    ['jaggery', 'tsp', 5, 383, 0],
    ['honey', 'tsp', 7, 304, 0.3],
    ['ghee', 'tsp', 5, 890, 0],
    ['oil|olive oil', 'tsp', 5, 884, 0],
    ['butter', 'tsp', 5, 717, 0.9],
    ['paneer', 'g', 1, 290, 18],
    ['tofu', 'g', 1, 120, 12],
    ['soya chunk|soya', 'g', 1, 345, 52],
    ['egg|whole egg', 'piece', 50, 143, 12.6],
    ['egg white', 'piece', 33, 52, 10.9],
    ['omelette|omelet', 'piece', 100, 155, 11],
    ['chicken breast', 'g', 1, 165, 31],
    ['chicken', 'g', 1, 190, 27],
    ['chicken curry', 'cup', 200, 140, 13],
    ['mutton curry', 'cup', 200, 170, 13],
    ['fish', 'g', 1, 150, 22],
    ['fish curry', 'cup', 200, 110, 12],
    ['prawn', 'g', 1, 99, 24],
    ['whey|whey protein|protein powder', 'scoop', 32, 380, 75],
    ['banana', 'piece', 110, 89, 1.1],
    ['apple', 'piece', 180, 52, 0.3],
    ['orange', 'piece', 130, 47, 0.9],
    ['mango', 'piece', 200, 60, 0.8],
    ['guava', 'piece', 100, 68, 2.6],
    ['papaya', 'cup', 145, 43, 0.5],
    ['watermelon', 'cup', 150, 30, 0.6],
    ['grape', 'cup', 150, 69, 0.7],
    ['pomegranate', 'cup', 90, 83, 1.7],
    ['date', 'piece', 8, 282, 2.5],
    ['almond|badam', 'piece', 1.2, 579, 21],
    ['cashew', 'piece', 1.5, 553, 18],
    ['walnut', 'piece', 4, 654, 15],
    ['peanut|groundnut', 'g', 1, 567, 26],
    ['peanut butter', 'tbsp', 16, 590, 25],
    ['sprout', 'cup', 100, 30, 3],
    ['salad|vegetable salad', 'cup', 100, 25, 1.2],
    ['cucumber', 'piece', 200, 15, 0.7],
    ['carrot', 'piece', 60, 41, 0.9],
    ['potato', 'piece', 150, 87, 1.9],
    ['sweet potato', 'piece', 130, 86, 1.6],
    ['vegetable curry|veg curry|sabzi|curry', 'cup', 200, 90, 2.2],
    ['ragi java|ragi malt', 'cup', 240, 45, 1],
    ['ragi ball|ragi mudda|ragi sangati', 'piece', 200, 110, 2],
    ['samosa', 'piece', 100, 300, 5],
    ['pakoda|bajji', 'piece', 20, 315, 7],
    ['biscuit', 'piece', 8, 480, 7],
    ['gulab jamun', 'piece', 50, 300, 5],
    ['laddu|ladoo', 'piece', 40, 430, 7],
    ['ice cream', 'cup', 100, 207, 3.5],
    ['pizza', 'slice', 107, 266, 11],
    ['burger', 'piece', 200, 250, 12],
    ['noodle', 'cup', 200, 140, 4],
    ['maggi', 'packet', 70, 440, 9],
    ['chip', 'g', 1, 536, 7],
    ['coconut water', 'glass', 240, 19, 0.7],
    ['juice', 'glass', 250, 45, 0.5],
    ['soft drink|coke|pepsi', 'glass', 250, 42, 0],
];

const UNITS: Record<string, string> = {
    g: 'g',
    gm: 'g',
    gms: 'g',
    gram: 'g',
    grams: 'g',
    kg: 'kg',
    ml: 'ml',
    l: 'litre',
    litre: 'litre',
    litres: 'litre',
    cup: 'cup',
    cups: 'cup',
    bowl: 'bowl',
    bowls: 'bowl',
    katori: 'katori',
    glass: 'glass',
    glasses: 'glass',
    tbsp: 'tbsp',
    tablespoon: 'tbsp',
    tablespoons: 'tbsp',
    tsp: 'tsp',
    teaspoon: 'tsp',
    teaspoons: 'tsp',
    spoon: 'tsp',
    spoons: 'tsp',
    scoop: 'scoop',
    scoops: 'scoop',
    slice: 'slice',
    slices: 'slice',
    piece: 'piece',
    pieces: 'piece',
    pc: 'piece',
    pcs: 'piece',
    nos: 'piece',
    no: 'piece',
    packet: 'packet',
    packets: 'packet',
    plate: 'plate',
    plates: 'plate',
    serving: 'serving',
    servings: 'serving',
};

const GRAMS: Record<string, number> = {
    g: 1,
    ml: 1,
    kg: 1000,
    litre: 1000,
    cup: 200,
    bowl: 200,
    katori: 150,
    glass: 250,
    tbsp: 15,
    tsp: 5,
};

/** Words that do not change what the food is. */
const PLAIN =
    /\b(boiled|steamed|cooked|plain|fresh|grilled|roasted|raw|hot|small|medium|large|big|soaked|mixed|homemade|low fat|skimmed|toned|warm|of|a|an)\b/g;

const singular = (word: string) =>
    word.length > 3 ? word.replace(/(?<=[^s])s$/, '') : word;

const key = (name: string) =>
    name
        .toLowerCase()
        .replace(/[^\p{L}\p{N} ]/gu, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .map(singular)
        .join(' ');

const FOODS = new Map(
    TABLE.flatMap(([names, unit, grams, kcal, protein]) =>
        names
            .split('|')
            .map(
                (name) => [key(name), { unit, grams, kcal, protein }] as const,
            ),
    ),
);

const UNIT_WORDS = Object.keys(UNITS)
    .sort((a, b) => b.length - a.length)
    .join('|');
const NUMBER = String.raw`\d+\s*\/\s*\d+|\d+(?:\.\d+)?`;
const LEADING = new RegExp(
    String.raw`^(${NUMBER})\s*(?:(${UNIT_WORDS})\b\.?)?\s*(?:of\s+)?(.+)$`,
    'i',
);
const TRAILING = new RegExp(
    String.raw`^(.+?)[\s:x-]*\(?\b(${NUMBER})\s*(${UNIT_WORDS})?\)?$`,
    'i',
);

function amount(text: string): number {
    const [top, bottom] = text.split('/').map(Number);

    return bottom ? top / bottom : top;
}

/** One food, such as "2 idli", "paneer 100 g" or "1 bowl khichdi 300 kcal". */
export function readFood(text: string, known: Food[] = []): Food | null {
    let rest = ` ${text} `
        .replace(/(\d),(?=\d{3}\b)/g, '$1')
        .replace('½', ' 1/2 ')
        .replace('¼', ' 1/4 ');
    let kcal: number | null = null;
    let protein: number | null = null;

    rest = rest.replace(
        /[(~-]*\s*(\d+(?:\.\d+)?)\s*k?cal(?:ories|s)?\b\.?\)?/i,
        (_, value: string) => {
            kcal = Math.round(Number(value));

            return ' ';
        },
    );
    rest = rest.replace(
        /[(~-]*\s*(\d+(?:\.\d+)?)\s*(?:g|gm|grams?)\s*(?:of\s+)?protein\b\)?/i,
        (_, value: string) => {
            protein = Math.round(Number(value) * 10);

            return ' ';
        },
    );
    rest = rest
        .replace(/^[\s•*·:–-]+|[\s:;.,–-]+$/g, '')
        .replace(/^an?\s+/i, '')
        .trim();

    if (!/\p{L}/u.test(rest)) {
        return null;
    }

    const leading = LEADING.exec(rest);
    const trailing = leading ? null : TRAILING.exec(rest);
    const [count, word, name] = leading
        ? [leading[1], leading[2], leading[3]]
        : trailing
          ? [trailing[2], trailing[3], trailing[1]]
          : [null, undefined, rest];
    const clean = name
        .replace(/[\s:(–-]+$/, '')
        .trim()
        .slice(0, 120);
    const unit = word ? UNITS[word.toLowerCase()] : null;
    const own = known.find((food) => key(food.name) === key(clean));
    const plain = key(clean).replace(PLAIN, ' ').replace(/\s+/g, ' ').trim();
    const typical = FOODS.get(key(clean)) ?? FOODS.get(plain);
    const usual = own?.unit ?? typical?.unit ?? 'serving';
    // "Paneer" alone means a portion, not one gram.
    const qty = count ? amount(count) : (unit ?? usual) === 'g' ? 100 : 1;

    if (!Number.isFinite(qty) || qty <= 0) {
        return null;
    }

    const food: Food = {
        name: clean.charAt(0).toUpperCase() + clean.slice(1),
        qty: Math.round(qty * 100) / 100,
        unit: unit ?? usual,
        kcal,
        protein,
    };

    if (kcal === null && own && own.kcal !== null && food.unit === own.unit) {
        const scale = qty / own.qty;
        food.kcal = Math.round(own.kcal * scale);
        food.protein ??=
            own.protein === null ? null : Math.round(own.protein * scale);
    } else if (kcal === null && typical) {
        const each =
            food.unit === typical.unit ? typical.grams : GRAMS[food.unit];

        if (each) {
            food.kcal = Math.round((typical.kcal * each * qty) / 100);
            food.protein ??= Math.round((typical.protein * each * qty) / 10);
        }
    }

    return food;
}

/** Everything on one line: "2 idli, 1 cup sambar and coffee". */
export function readFoods(text: string, known: Food[] = []): Food[] {
    return text
        .split(/[;\n+&]|,(?!\d{3}\b)|\s(?:and|with)\s/i)
        .map((part) => readFood(part, known))
        .filter((food) => food !== null);
}

export const portion = (food: { qty: number | null; unit: string | null }) =>
    food.qty === null
        ? ''
        : food.unit === 'g' || food.unit === 'ml' || food.unit === 'kg'
          ? `${food.qty} ${food.unit}`
          : `${food.qty} ${food.unit ?? ''}${food.qty > 1 && food.unit && !/^(tsp|tbsp)$/.test(food.unit) ? (food.unit.endsWith('s') ? 'es' : 's') : ''}`.trim();
