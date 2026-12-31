import { expect, test } from 'vite-plus/test';
import { finishLoan, monthsText, toPaise } from '@/lib/loan';

test('agrees with the server on how a loan ends', () => {
    // The same numbers as RepeatingTest.
    expect(finishLoan(10000000, 1200, 3400221)).toEqual({
        months: 3,
        interest: 200664,
    });
    expect(finishLoan(10000000, 1200, 90000)).toBeNull();
    expect(finishLoan(0, 1200, 90000)).toEqual({ months: 0, interest: 0 });
});

test('reads and says amounts and time', () => {
    expect([toPaise('1,250.5'), toPaise('abc'), toPaise('')]).toEqual([
        125050, 0, 0,
    ]);
    expect([monthsText(1), monthsText(24), monthsText(30)]).toEqual([
        '1 month',
        '2 years',
        '2 years 6 months',
    ]);
});
