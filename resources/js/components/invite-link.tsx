import { usePage } from '@inertiajs/react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useClipboard } from '@/hooks/use-clipboard';

/** The link just made. The server keeps no copy, so this is the only time it shows. */
export default function InviteLink() {
    const link = usePage().flash.inviteLink as string | undefined;
    const [copied, copy] = useClipboard();

    if (!link) {
        return null;
    }

    return (
        <div className="space-y-2 rounded-2xl bg-accent p-4">
            <p className="text-sm">
                Copy this now and send it to them. It is not shown again.
            </p>
            <div className="flex gap-2">
                <Input
                    readOnly
                    value={link}
                    aria-label="Invite link"
                    onFocus={(event) => event.target.select()}
                />
                <Button type="button" onClick={() => void copy(link)}>
                    {copied === link ? <Check /> : <Copy />}
                    {copied === link ? 'Copied' : 'Copy'}
                </Button>
            </div>
        </div>
    );
}
