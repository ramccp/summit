import { Form, Head, router } from '@inertiajs/react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import InviteLink from '@/components/invite-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { invite, revoke, signup } from '@/routes/members';

type Props = {
    members: { id: number; name: string; is_admin: boolean }[];
    invites: { id: number; label: string; expires_at: string }[];
    openSignup: boolean;
};

export default function Members({ members, invites, openSignup }: Props) {
    return (
        <>
            <Head title="Members" />

            <section className="space-y-4">
                <Heading
                    variant="small"
                    title="Members"
                    description="You can see who has joined. What each person records stays private to them."
                />
                <ul className="divide-y divide-border">
                    {members.map((member) => (
                        <li key={member.id} className="flex py-3">
                            <span className="flex-1">{member.name}</span>
                            {member.is_admin && (
                                <span className="text-sm text-muted-foreground">
                                    Owner
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            </section>

            <section className="space-y-4">
                <Heading
                    variant="small"
                    title="Invite someone"
                    description="Makes a link that works once, for 7 days. They get their own private space. To share a monthly cap with someone, invite them from Money, Family instead."
                />
                <Form {...invite.form()} resetOnSuccess>
                    {({ errors, processing }) => (
                        <div className="grid gap-2">
                            <Label htmlFor="label">Who is it for?</Label>
                            <div className="flex gap-2">
                                <Input
                                    id="label"
                                    name="label"
                                    required
                                    maxLength={80}
                                />
                                <Button disabled={processing}>Make link</Button>
                            </div>
                            <InputError message={errors.label} />
                        </div>
                    )}
                </Form>
                <InviteLink />
                {invites.length > 0 && (
                    <ul className="divide-y divide-border">
                        {invites.map((item) => (
                            <li
                                key={item.id}
                                className="flex items-center gap-3 py-2"
                            >
                                <span className="flex-1">{item.label}</span>
                                <span className="text-sm text-muted-foreground">
                                    until{' '}
                                    {new Date(
                                        item.expires_at,
                                    ).toLocaleDateString('en-IN', {
                                        day: 'numeric',
                                        month: 'short',
                                    })}
                                </span>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                        router.delete(revoke.url(item.id), {
                                            preserveScroll: true,
                                        })
                                    }
                                >
                                    Cancel invite
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="space-y-4">
                <Heading
                    variant="small"
                    title="Open sign-up"
                    description={
                        openSignup
                            ? 'On. Anyone who finds this site can make their own private account.'
                            : 'Off. Only people with an invite link can join.'
                    }
                />
                <Button
                    variant="secondary"
                    onClick={() =>
                        router.put(
                            signup.url(),
                            { on: !openSignup },
                            { preserveScroll: true },
                        )
                    }
                >
                    {openSignup ? 'Switch off' : 'Let anyone sign up'}
                </Button>
            </section>
        </>
    );
}
