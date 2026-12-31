export const litres = (ml: number) =>
    `${(ml / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} L`;

export const kilos = (grams: number) =>
    `${(grams / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg`;

export const count = (value: number) => value.toLocaleString('en-IN');

/** Protein is kept in tenths of a gram. */
export const protein = (tenths: number) => `${Math.round(tenths / 10)} g`;
