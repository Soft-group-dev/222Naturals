import {
    ChartNoAxesCombined,
    ClipboardList,
    Clock3,
    Factory,
    FileText,
    Landmark,
    LayoutDashboard,
    Layers3,
    Package,
    PackageCheck,
    Percent,
    Scale,
    Settings,
    ShieldCheck,
    Store,
    UsersRound,
} from 'lucide-react';
import type { NavItem } from '@/types';

export const adminSections = [
    {
        id: 'analytics',
        title: 'Analitika',
        icon: ChartNoAxesCombined,
        description:
            'Savdo aylanmasi, komissiya, buyurtmalar va mijozlar o‘sishini kuzating.',
    },
    {
        id: 'kyb',
        title: 'Sotuvchini tekshirish',
        icon: ShieldCheck,
        description:
            'Sotuvchi litsenziyasi va hujjatlarini tekshirib, arizani tasdiqlang yoki rad eting.',
    },
    {
        id: 'products',
        title: 'Mahsulot moderatsiyasi',
        icon: PackageCheck,
        description:
            'Katalogga yuborilgan mahsulotlarni tekshirib, nashrga ruxsat bering yoki rad eting.',
    },
    {
        id: 'disputes',
        title: 'Nizolar',
        icon: Scale,
        description:
            'Buyurtma bo‘yicha murojaatlarni tekshiring va yakuniy qaror kiriting.',
    },
    {
        id: 'payments',
        title: 'Eskrou to‘lovlari',
        icon: Landmark,
        description:
            'Kutilayotgan to‘lovlarni tekshiring va tasdiqlangan summani buyurtma eskrousiga o‘tkazing.',
    },
    {
        id: 'commissions',
        title: 'Komissiyalar',
        icon: Percent,
        description:
            'Platforma, toifa va sotuvchi bo‘yicha komissiya stavkalarini belgilang.',
    },
    {
        id: 'users',
        title: 'Foydalanuvchilar va rollar',
        icon: UsersRound,
        description:
            'Akkauntlarni toping, holatini boshqaring va ruxsatingiz bo‘lsa rollarni tahrirlang.',
    },
    {
        id: 'site-settings',
        title: 'Sayt sozlamalari',
        icon: Settings,
        description:
            'Do‘konda ko‘rsatiladigan sayt nomi, aloqa ma’lumotlari va ijtimoiy tarmoq havolalarini tahrirlang.',
    },
] as const;

export const vendorSections = [
    { id: 'products', access: 'products', title: 'Mahsulotlar', icon: Package },
    {
        id: 'vendor-orders',
        access: 'orders',
        title: 'Kelgan buyurtmalar',
        icon: ClipboardList,
    },
    {
        id: 'vendor-rfqs',
        access: 'rfqs',
        title: 'Ochiq RFQlar',
        icon: FileText,
    },
] as const;

export const roleLabels: Record<string, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    supplier: 'Sotuvchi',
    buyer: 'Oddiy foydalanuvchi',
};

export type AdminAccess = Partial<
    Record<(typeof adminSections)[number]['id'] | 'roles', boolean>
>;

export function adminHref(section: (typeof adminSections)[number]['id']) {
    return `/admin?section=${section}`;
}

export const analyticsViews = [
    {
        id: 'overview',
        title: 'Umumiy analitika',
        icon: ChartNoAxesCombined,
        description: adminSections[0].description,
    },
    {
        id: 'time',
        title: 'Vaqt analitikasi',
        icon: Clock3,
        description:
            'Xarid va tashriflarning sana, soat va hafta kuni bo‘yicha taqsimotini ko‘ring.',
    },
    {
        id: 'categories',
        title: 'Kategoriya analitikasi',
        icon: Layers3,
        description:
            'Toifa, mahsulot va mavsum bo‘yicha sotuvlarni taqqoslang.',
    },
] as const;

export type AnalyticsView = (typeof analyticsViews)[number]['id'];

export function analyticsHref(view: AnalyticsView) {
    const base = adminHref('analytics');
    return view === 'overview' ? base : `${base}&report=${view}`;
}

export type VendorMenu = {
    id: number;
    name: string;
    products: boolean;
    orders: boolean;
    rfqs: boolean;
    editSkus: boolean;
    editTiers: boolean;
    manageOrders: boolean;
    submitQuotes: boolean;
};

export type MarketplaceNavigation = {
    admin: AdminAccess;
    roles: string[];
    canAccessDashboard: boolean;
    canBuy: boolean;
    canSample: boolean;
    canSupply: boolean;
    vendors: VendorMenu[];
};

function supplierSection(section: string, vendor?: number) {
    const query = new URLSearchParams({ section });
    if (vendor !== undefined) query.set('vendor', String(vendor));
    return `/dashboard?${query}`;
}

const panelHome: NavItem = {
    title: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
};

export const panelAccount: NavItem[] = [
    { title: 'Profil sozlamalari', href: '/settings/profile', icon: Settings },
    { title: 'Xavfsizlik', href: '/settings/security', icon: ShieldCheck },
    { title: 'Do‘kon', href: '/', icon: Store },
];

export function panelLinks(nav: MarketplaceNavigation | null) {
    const hasAdmin = adminSections.some(({ id }) => nav?.admin[id]);
    const dashboard = nav?.canAccessDashboard
        ? [
              {
                  ...panelHome,
                  help: hasAdmin
                      ? 'Boshqaruv panelining asosiy ko‘rinishini ochadi.'
                      : undefined,
              },
          ]
        : [];
    const admin = adminSections
        .filter(({ id }) => id !== 'analytics' && nav?.admin[id])
        .map(({ id, title, icon, description }) => ({
            title,
            href: adminHref(id),
            icon,
            help: description,
        }));
    const analytics = nav?.admin.analytics
        ? analyticsViews.map(({ id, title, icon, description }) => ({
              title,
              icon,
              help: description,
              href: analyticsHref(id),
          }))
        : [];
    const supplier: NavItem[] = nav?.canSupply
        ? [
              {
                  title: 'Sotuvchi profili',
                  href: supplierSection('profile'),
                  icon: Factory,
              },
          ]
        : [];
    const vendors = (nav?.vendors ?? []).flatMap((vendor) => {
        const items = vendorSections
            .filter(({ access }) => vendor[access])
            .map(({ id, title, icon }) => ({
                title,
                icon,
                href: supplierSection(id, vendor.id),
            }));
        return items.length
            ? [{ id: vendor.id, label: vendor.name, items }]
            : [];
    });

    return { dashboard, admin, analytics, supplier, vendors };
}
