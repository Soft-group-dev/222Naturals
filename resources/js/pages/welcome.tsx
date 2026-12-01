import { usePage } from '@inertiajs/react';
import MarketplaceApp from '@/components/MarketplaceApp';

export default function Welcome() {
    const { auth, sidebarNavigation } = usePage().props;

    return (
        <MarketplaceApp
            user={auth.user}
            canAccessDashboard={sidebarNavigation?.canAccessDashboard}
            canBuy={sidebarNavigation?.canBuy}
            canSample={sidebarNavigation?.canSample}
        />
    );
}
