import { usePage } from '@inertiajs/react';
import { ChartNoAxesCombined, Factory } from 'lucide-react';
import { NavMain } from '@/components/nav-main';
import { Sidebar, SidebarContent } from '@/components/ui/sidebar';
import {
    adminSections,
    panelAccount,
    panelLinks,
} from '@/lib/marketplace-navigation';

export function AppSidebar() {
    const { sidebarNavigation } = usePage().props;
    const { dashboard, admin, analytics, supplier, vendors } =
        panelLinks(sidebarNavigation);

    return (
        <Sidebar collapsible="icon">
            <SidebarContent aria-label="Panel bo‘limlari">
                {!!dashboard.length && <NavMain items={dashboard} />}
                {!!analytics.length && (
                    <NavMain
                        label="Analitika"
                        icon={ChartNoAxesCombined}
                        items={analytics}
                        help={adminSections[0].description}
                    />
                )}
                {!!admin.length && <NavMain items={admin} />}
                {!!supplier.length && (
                    <NavMain label="Sotuvchi" icon={Factory} items={supplier} />
                )}
                {vendors.map(({ id, label, items }) => (
                    <NavMain
                        key={id}
                        label={label}
                        icon={Factory}
                        items={items}
                    />
                ))}
                <div className="metis-nav-label">Akkaunt</div>
                <NavMain items={panelAccount} />
            </SidebarContent>
        </Sidebar>
    );
}
