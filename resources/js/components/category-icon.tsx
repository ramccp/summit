import {
    Briefcase,
    Bus,
    CircleEllipsis,
    Dumbbell,
    Fuel,
    Gift,
    GraduationCap,
    HeartPulse,
    House,
    Landmark,
    PawPrint,
    PiggyBank,
    Plane,
    ReceiptText,
    Shirt,
    ShoppingBasket,
    Smartphone,
    Store,
    Ticket,
    Users,
    Utensils,
} from 'lucide-react';
import { createElement } from 'react';

/** Keep the same as Category::ICONS. */
export const ICONS = {
    basket: ShoppingBasket,
    food: Utensils,
    bus: Bus,
    fuel: Fuel,
    bill: ReceiptText,
    home: House,
    health: HeartPulse,
    shopping: Shirt,
    family: Users,
    education: GraduationCap,
    fun: Ticket,
    work: Briefcase,
    store: Store,
    savings: PiggyBank,
    gift: Gift,
    plane: Plane,
    phone: Smartphone,
    pet: PawPrint,
    fitness: Dumbbell,
    loan: Landmark,
    other: CircleEllipsis,
};

export default function CategoryIcon({
    name,
    className = 'size-5',
}: {
    name?: string;
    className?: string;
}) {
    return createElement(ICONS[name as keyof typeof ICONS] ?? CircleEllipsis, {
        className,
        'aria-hidden': true,
    });
}
