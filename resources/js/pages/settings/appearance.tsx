import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';
import { edit as editAppearance } from '@/routes/appearance';

export default function Appearance() {
    return (
        <>
            <Head title="Ko‘rinish sozlamalari" />

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Ko‘rinish sozlamalari"
                    description="Panel uchun rang rejimini tanlang."
                />
                <AppearanceTabs />
            </div>
        </>
    );
}

Appearance.layout = {
    breadcrumbs: [
        {
            title: 'Ko‘rinish sozlamalari',
            href: editAppearance(),
        },
    ],
};
