export type Slot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

/** Protein is in tenths of a gram, weights are in grams, water is in millilitres. */
export type Food = {
    name: string;
    qty: number;
    unit: string;
    kcal: number | null;
    protein: number | null;
};

export type Meal = Food & {
    id: number;
    slot: Slot;
    plan_item_id: number | null;
};

export type PlanItem = {
    id: number;
    /** 1 is Monday, 7 is Sunday, null is every day. */
    weekday: number | null;
    name: string;
    slot: Slot | null;
    qty: number | null;
    unit: string | null;
    kcal: number | null;
    protein: number | null;
    sets: number | null;
    reps: string | null;
    weight: number | null;
};

export type PlanDay = {
    id: number;
    title: string;
    starts_on: string;
    ends_on: string;
    dayNumber: number;
    days: number;
    hasFile: boolean;
    items: PlanItem[];
};

export type Plan = {
    id: number;
    kind: 'diet' | 'workout';
    title: string;
    starts_on: string;
    ends_on: string;
    hasFile: boolean;
    items: PlanItem[];
};

export type HealthTargets = {
    water: number;
    steps: number;
    kcal: number | null;
    protein: number | null;
    weight: number | null;
};

export type HealthRecord = {
    water: number;
    steps: number | null;
    weight: number | null;
};

export type GymSet = {
    id: number;
    exercise: string;
    weight: number;
    reps: number;
};
