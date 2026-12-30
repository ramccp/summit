import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** A single line that adds an item and stays ready for the next one. */
export default function AddLine({
    label,
    placeholder,
    url,
    extra,
}: {
    label: string;
    placeholder: string;
    url: string;
    extra: Record<string, string | null>;
}) {
    const [title, setTitle] = useState('');
    const [busy, setBusy] = useState(false);

    return (
        <form
            className="flex gap-2"
            onSubmit={(event) => {
                event.preventDefault();

                if (!title.trim() || busy) {
                    return;
                }

                router.post(
                    url,
                    { title, ...extra },
                    {
                        preserveScroll: true,
                        preserveState: true,
                        onStart: () => setBusy(true),
                        onFinish: () => setBusy(false),
                        onSuccess: () => setTitle(''),
                    },
                );
            }}
        >
            <Input
                value={title}
                maxLength={200}
                aria-label={label}
                placeholder={placeholder}
                onChange={(event) => setTitle(event.target.value)}
            />
            <Button variant="secondary" disabled={busy || !title.trim()}>
                Add
            </Button>
        </form>
    );
}
