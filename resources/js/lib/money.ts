/** 12345650 paise becomes "₹1,23,456.50". Paise show only when there are any. */
export function rupees(paise: number): string {
    return `${paise < 0 ? '-' : ''}₹${digits(paise)}`;
}

export function digits(paise: number): string {
    const whole = Math.floor(Math.abs(paise) / 100).toLocaleString('en-IN');
    const rest = Math.abs(paise) % 100;

    return rest ? `${whole}.${String(rest).padStart(2, '0')}` : whole;
}

/** The plain number for an input box: 125050 becomes "1250.50". */
export function typed(paise: number): string {
    const rest = Math.abs(paise) % 100;

    return `${paise < 0 ? '-' : ''}${Math.floor(Math.abs(paise) / 100)}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** What an account holds, or what is owed on a card. */
export function holding(account: { kind: string; balance: number }): string {
    return account.kind === 'card' && account.balance < 0
        ? `${rupees(-account.balance)} owed`
        : rupees(account.balance);
}
