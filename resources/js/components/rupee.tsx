import { digits } from '@/lib/money';

/** A large amount. The heading font has no rupee sign, so the sign uses the text font. */
export default function Rupee({ paise }: { paise: number }) {
    return (
        <span className="whitespace-nowrap">
            {paise < 0 && '-'}
            <span className="mr-[0.06em] font-sans text-[0.82em] font-medium">
                ₹
            </span>
            {digits(paise)}
        </span>
    );
}
