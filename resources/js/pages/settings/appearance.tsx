import { Head } from '@inertiajs/react';
import Heading from '@/components/heading';
import SkySwitch from '@/components/sky-switch';

export default function Appearance() {
    return (
        <>
            <Head title="Sky" />
            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Sky"
                    description="The first option follows the time of day and turns dark at night. The others stay as you set them on this device."
                />
                <SkySwitch />
            </div>
        </>
    );
}
