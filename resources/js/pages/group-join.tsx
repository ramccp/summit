import { Head, Link, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PageTitle from '@/components/page-title';
import { Button } from '@/components/ui/button';
import { group } from '@/routes';
import { join } from '@/routes/group';

type Props = {
    invite: string | null;
    name: string | null;
    current: string | null;
};

export default function GroupJoin({ invite, name, current }: Props) {
    const form = useForm({ invite });

    return (
        <>
            <Head title="Join a group" />
            <div className="relative mx-auto max-w-2xl px-4 md:px-6">
                <PageTitle>
                    {invite ? `Join ${name}` : 'Join a group'}
                </PageTitle>
                <div className="grid gap-4 rounded-3xl p-5 glass md:p-8">
                    {!invite && (
                        <p>
                            This invite has been used or has expired. Ask for a
                            new link.
                        </p>
                    )}
                    {invite && current && (
                        <>
                            <p>
                                You are already in {current}. Leave it first,
                                then open this link again.
                            </p>
                            <Button asChild className="justify-self-start">
                                <Link href={group.url()}>Go to {current}</Link>
                            </Button>
                        </>
                    )}
                    {invite && !current && (
                        <form
                            className="grid gap-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.post(join.url());
                            }}
                        >
                            <p>
                                You will share one monthly cap. The group sees
                                only the expenses you choose to share: the
                                amount, day, category and note. Everything else
                                stays private to you.
                            </p>
                            <InputError message={form.errors.invite} />
                            <Button
                                className="justify-self-start"
                                disabled={form.processing}
                            >
                                Join {name}
                            </Button>
                        </form>
                    )}
                </div>
            </div>
        </>
    );
}
