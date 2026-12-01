import { Head, Link } from '@inertiajs/react';
import { ArrowUpRight, LayoutDashboard } from 'lucide-react';
import { AdminInfo } from '@/components/admin/admin-info';
import Analytics from '@/components/admin/analytics';
import { DetailAnalytics } from '@/components/admin/detail-analytics';
import {
    Disputes,
    ModerationQueue,
    Payments,
} from '@/components/admin/operations';
import {
    Commissions,
    SiteSettingsForm,
    Users,
} from '@/components/admin/settings';
import {
    adminHref,
    adminSections,
    analyticsViews,
} from '@/lib/marketplace-navigation';
import type { AdminAccess } from '@/lib/marketplace-navigation';

const summaries = {
    analytics: 'Savdo aylanmasi, komissiya, buyurtmalar va mijozlar o‘sishi.',
    kyb: 'Sotuvchilar ro‘yxati, litsenziyalari va tasdiqlovchi hujjatlari.',
    products: 'Katalogga yuborilgan mahsulotlarni tekshiring.',
    disputes: 'Buyurtma bo‘yicha murojaatlar va ularning yechimlari.',
    payments: 'Tasdiqlangan to‘lovlarni buyurtma eskrousiga biriktiring.',
    commissions: 'Platforma, toifa va sotuvchi bo‘yicha stavkalar.',
    users: 'Akkauntlar, ularning holati va rollari.',
    'site-settings':
        'Sayt nomi, aloqa ma’lumotlari va ijtimoiy tarmoq havolalari.',
};

export default function AdminWorkspace({
    access,
    actorId,
    requested,
    report,
    dashboardName,
}: {
    access: AdminAccess;
    actorId: number;
    requested?: string | null;
    report?: string | null;
    dashboardName?: string;
}) {
    const visible = adminSections.filter(({ id }) => access[id]);
    const selected = visible.find(({ id }) => id === requested) ?? visible[0];
    const section = selected?.id;
    const analytics =
        analyticsViews.find(({ id }) => id === report) ?? analyticsViews[0];
    const title =
        section === 'analytics'
            ? analytics.title
            : (selected?.title ?? 'Boshqaruv');
    const pageTitle = dashboardName ? 'Dashboard' : title;
    const description =
        section === 'analytics' ? analytics.description : selected?.description;
    const heading = (
        <div>
            <h1>
                {pageTitle}
                {description && (
                    <AdminInfo label={pageTitle} text={description} />
                )}
            </h1>
            {section && (
                <p>
                    {dashboardName
                        ? `Salom, ${dashboardName}`
                        : summaries[section]}
                </p>
            )}
        </div>
    );

    return (
        <div className="ma-shell ma-pane admin-workspace">
            <Head title={pageTitle} />
            <div className="ma-content">
                {section !== 'analytics' && (
                    <header className="admin-page-heading">
                        {heading}
                        {access.analytics && (
                            <Link
                                className="ma-button ma-quiet"
                                href={adminHref('analytics')}
                            >
                                <LayoutDashboard size={16} aria-hidden="true" />
                                Analitika
                                <ArrowUpRight size={14} aria-hidden="true" />
                            </Link>
                        )}
                    </header>
                )}
                {section === 'analytics' &&
                    (analytics.id === 'overview' ? (
                        <Analytics access={access} heading={heading} />
                    ) : (
                        <DetailAnalytics
                            key={analytics.id}
                            view={analytics.id}
                            title={analytics.title}
                            help={analytics.description}
                        />
                    ))}
                {section === 'kyb' && (
                    <ModerationQueue key="vendors" kind="vendors" />
                )}
                {section === 'products' && (
                    <ModerationQueue key="products" kind="products" />
                )}
                {section === 'disputes' && <Disputes />}
                {section === 'payments' && <Payments />}
                {section === 'commissions' && <Commissions />}
                {section === 'site-settings' && <SiteSettingsForm />}
                {section === 'users' && (
                    <Users canEditRoles={!!access.roles} actorId={actorId} />
                )}
            </div>
        </div>
    );
}
