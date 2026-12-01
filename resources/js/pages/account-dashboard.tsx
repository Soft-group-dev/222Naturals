import { Head, usePage } from '@inertiajs/react';
import { Factory } from 'lucide-react';
import { Empty } from '@/components/admin/shared';
import AdminWorkspace from '@/components/admin/workspace';
import { LiveOrders } from '@/components/marketplace/live-orders';
import { Rfqs } from '@/components/marketplace/rfqs';
import {
    SupplierProducts,
    SupplierProfile,
} from '@/components/marketplace/supplier';
import type { Vendor } from '@/components/marketplace/supplier';
import { PanelHeading } from '@/components/panel-heading';
import { adminSections, vendorSections } from '@/lib/marketplace-navigation';

const profileSection = {
    id: 'profile',
    title: 'Sotuvchi profili',
    icon: Factory,
    description: 'Korxona ma’lumotlari, tekshiruv hujjatlari va ichki balans.',
} as const;

const vendorDescriptions = {
    products: 'Katalog mahsulotlari, SKU variantlari va ulgurji narxlar.',
    'vendor-orders': 'Kiruvchi buyurtmalar va yetkazib berish holatlari.',
    'vendor-rfqs': 'Ochiq narx so‘rovlari va tijorat takliflari.',
};

export default function AccountDashboard({
    vendor,
}: {
    vendor: Vendor | null;
}) {
    const {
        props: {
            auth: { user },
            sidebarNavigation: nav,
        },
        url,
    } = usePage();
    const query = new URL(url, 'http://localhost').searchParams;
    const requestedVendor = query.get('vendor');
    const selectedVendor =
        requestedVendor === null
            ? (nav?.vendors.find(({ id }) => id === vendor?.id) ??
              nav?.vendors[0])
            : nav?.vendors.find(({ id }) => String(id) === requestedVendor);
    const sections = [
        ...(nav?.canSupply ? [profileSection] : []),
        ...vendorSections
            .filter(({ access }) => selectedVendor?.[access])
            .map((section) => ({
                ...section,
                description: vendorDescriptions[section.id],
            })),
    ];
    const requestedSection = sections.find(
        ({ id }) => id === query.get('section'),
    );
    const access = nav?.admin;

    if (
        !requestedSection &&
        access &&
        adminSections.some(({ id }) => access[id])
    ) {
        return (
            <AdminWorkspace
                access={access}
                actorId={user.id}
                dashboardName={user.name}
            />
        );
    }

    const selected = requestedSection ?? sections[0];
    const title = selected?.title ?? 'Dashboard';

    return (
        <div className="ma-shell ma-pane">
            <Head title={title} />
            <div className="ma-content">
                <PanelHeading
                    group={
                        selected?.id === 'profile'
                            ? 'Sotuvchi'
                            : (selectedVendor?.name ?? 'Sotuvchi')
                    }
                    title={title}
                    description={selected?.description}
                    icon={selected?.icon ?? Factory}
                />
                {!selected && (
                    <Empty>Sizga sotuvchi bo‘limlari biriktirilmagan.</Empty>
                )}
                {selected?.id === 'profile' && (
                    <SupplierProfile vendor={vendor} />
                )}
                {selected?.id === 'products' && selectedVendor && (
                    <SupplierProducts
                        key={selectedVendor.id}
                        vendorId={selectedVendor.id}
                        canEditSkus={selectedVendor.editSkus}
                        canEditTiers={selectedVendor.editTiers}
                    />
                )}
                {selected?.id === 'vendor-orders' && selectedVendor && (
                    <LiveOrders
                        key={selectedVendor.id}
                        vendorId={selectedVendor.id}
                        canManageVendor={selectedVendor.manageOrders}
                    />
                )}
                {selected?.id === 'vendor-rfqs' && selectedVendor && (
                    <Rfqs
                        key={selectedVendor.id}
                        vendorId={selectedVendor.id}
                        canSubmit={selectedVendor.submitQuotes}
                    />
                )}
            </div>
        </div>
    );
}
