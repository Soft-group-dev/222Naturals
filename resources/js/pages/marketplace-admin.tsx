import { usePage } from '@inertiajs/react';
import AdminWorkspace from '@/components/admin/workspace';
import type { AdminAccess } from '@/lib/marketplace-navigation';

export default function MarketplaceAdmin({ access }: { access: AdminAccess }) {
    const {
        props: { auth },
        url,
    } = usePage();
    const query = new URL(url, 'http://localhost').searchParams;

    return (
        <AdminWorkspace
            access={access}
            actorId={auth.user.id}
            requested={query.get('section')}
            report={query.get('report')}
        />
    );
}
