import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import MoneyHeader from '@/components/money-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { store } from '@/routes/group';

export default function GroupStart() {
    return (
        <>
            <Head title="Share a monthly cap" />
            <div className="relative mx-auto max-w-6xl px-4 md:px-6">
                <MoneyHeader view="group" />
                <section className="max-w-2xl rounded-3xl p-5 glass md:p-8">
                    <h2 className="font-display text-2xl">
                        Share one monthly cap
                    </h2>
                    <div className="mt-3 grid max-w-[60ch] gap-3">
                        <p>
                            Make a group for the people you share costs with and
                            set how much you all want to spend in a month. When
                            someone adds an expense and ticks share, it comes
                            off that cap and still counts in their own spending.
                        </p>
                        <p className="text-muted-foreground">
                            The group sees the amount, day, category and note of
                            shared expenses. It never sees anyone’s accounts,
                            balances, bills or other entries.
                        </p>
                    </div>
                    <Form {...store.form()} className="mt-6">
                        {({ errors, processing }) => (
                            <div className="grid gap-2">
                                <Label htmlFor="group-name">Group name</Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="group-name"
                                        name="name"
                                        required
                                        maxLength={40}
                                        defaultValue="Family"
                                    />
                                    <Button disabled={processing}>
                                        Make the group
                                    </Button>
                                </div>
                                <InputError message={errors.name} />
                            </div>
                        )}
                    </Form>
                    <p className="mt-6 text-sm text-muted-foreground">
                        Joining someone else’s group? Open the invite link they
                        sent you.
                    </p>
                </section>
            </div>
        </>
    );
}
