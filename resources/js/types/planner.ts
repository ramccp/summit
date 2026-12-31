export type Task = {
    id: number;
    title: string;
    notes: string | null;
    due_on: string | null;
    done_on: string | null;
};

/** Every amount is in whole paise. */
export type EntryKind = 'expense' | 'income' | 'transfer';
export type AccountKind = 'cash' | 'bank' | 'upi' | 'card';

export type Entry = {
    id: number;
    kind: EntryKind;
    amount: number;
    happened_on: string;
    account_id: number;
    to_account_id: number | null;
    category_id: number | null;
    note: string | null;
    bill: 'photo' | 'pdf' | null;
    /** Also counts towards the group's monthly cap. */
    shared: boolean;
};

export type Category = {
    id: number;
    name: string;
    kind: 'expense' | 'income';
    icon: string;
    archived: boolean;
};

export type Account = {
    id: number;
    name: string;
    kind: AccountKind;
    archived: boolean;
};

export type AccountWithBalance = Account & { opening: number; balance: number };

export type BudgetRow = {
    id: number;
    name: string;
    icon: string;
    limit: number;
    spent: number;
};

export type MonthTotals = {
    spent: number;
    received: number;
    limit: number;
    left: number;
    perDay: number | null;
    daysLeft: number | null;
};

/** Shared with every page, so the + button works anywhere. */
export type QuickMoney = {
    today: string;
    accounts: Account[];
    categories: Category[];
    lastAccount: number | null;
    group: { id: number; name: string } | null;
};

export type GroupTotals = {
    cap: number;
    spent: number;
    left: number;
    perDay: number | null;
    daysLeft: number | null;
};

export type GroupPerson = {
    id: number;
    name: string;
    member: boolean;
    color: number | null;
    spent: number;
};

/** What the group sees of a shared expense. */
export type GroupEntry = {
    id: number;
    user_id: number;
    amount: number;
    happened_on: string;
    note: string | null;
    category: string;
    icon: string;
};

export type RepeatType = 'rent' | 'emi' | 'card' | 'bill' | 'income';

/** One date on which something is to be paid or received. */
export type Due = {
    id: number;
    due_on: string;
    type: RepeatType;
    kind: 'expense' | 'income';
    name: string;
    person: string | null;
    amount: number;
    paid: number;
    state: 'paid' | 'skipped' | 'part' | 'late' | 'due';
    account_id: number | null;
    shared: boolean;
};

/** `rate` is in hundredths of a percent a year. */
export type LoanState = {
    balance: number;
    principal: number;
    rate: number;
    emi: number;
    monthsLeft: number | null;
    interestLeft: number;
    interestPaid: number;
    nextInterest: number;
    nextPrincipal: number;
    endsOn: string | null;
};

export type Repeating = {
    id: number;
    type: RepeatType;
    name: string;
    every: 'week' | 'month' | 'quarter' | 'half' | 'year';
    starts_on: string;
    ends_on: string | null;
    amount: number;
    account_id: number | null;
    category_id: number | null;
    shared: boolean;
    person: string | null;
    deposit: number | null;
    stopped: boolean;
    paidEver: boolean;
    thisYear: number;
    history: Due[];
    loan: LoanState | null;
};
