import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

/** Sits at the bottom of a phone, in the middle of a larger screen, and scrolls when tall. */
export default function Sheet({
    title,
    onClose,
    children,
}: {
    title: string;
    onClose: () => void;
    children: ReactNode;
}) {
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                aria-describedby={undefined}
                className="top-auto bottom-3 max-h-[calc(100dvh-1.5rem)] max-w-[calc(100%-1.5rem)] translate-y-0 overflow-y-auto rounded-3xl p-5 sm:top-1/2 sm:bottom-auto sm:max-w-md sm:-translate-y-1/2 sm:p-6"
            >
                <DialogTitle className="font-display text-xl font-normal">
                    {title}
                </DialogTitle>
                {children}
            </DialogContent>
        </Dialog>
    );
}
