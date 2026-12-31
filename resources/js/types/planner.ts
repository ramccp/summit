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
};
