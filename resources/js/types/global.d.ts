import type { Auth } from '@/types/auth';
import type { QuickMoney } from '@/types/planner';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            money: QuickMoney | null;
            [key: string]: unknown;
        };
    }
}
