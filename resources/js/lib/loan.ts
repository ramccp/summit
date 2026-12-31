/** The same sum as App\Support\Loan::finish, so an extra payment can be tried out while typing. */
export function finishLoan(
    balance: number,
    rate: number,
    emi: number,
): { months: number; interest: number } | null {
    let months = 0;
    let total = 0;

    while (balance > 0) {
        const interest = Math.round((balance * rate) / 120000);

        if (emi <= interest || ++months > 600) {
            return null;
        }

        total += interest;
        const owed = balance + interest;
        balance = owed <= Math.floor((emi * 101) / 100) ? 0 : owed - emi;
    }

    return { months, interest: total };
}

/** What someone typed as rupees, in paise. Zero when it is not an amount. */
export function toPaise(text: string): number {
    const plain = text.replace(/[,\s₹]/g, '');

    return /^\d{1,10}(\.\d{1,2})?$/.test(plain)
        ? Math.round(Number(plain) * 100)
        : 0;
}

export function monthsText(months: number): string {
    const years = Math.floor(months / 12);
    const rest = months % 12;

    return [
        years && `${years} ${years === 1 ? 'year' : 'years'}`,
        rest && `${rest} ${rest === 1 ? 'month' : 'months'}`,
    ]
        .filter(Boolean)
        .join(' ');
}
