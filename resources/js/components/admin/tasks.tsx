import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AdminInfo } from '@/components/admin/admin-info';
import { adminHref, adminSections } from '@/lib/marketplace-navigation';
import type { AdminAccess } from '@/lib/marketplace-navigation';
import { useMarketplaceData } from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';

const queues = [
    {
        id: 'kyb',
        title: 'Tekshiruvdagi sotuvchilar',
        url: '/api/admin/vendors?status=pending',
    },
    {
        id: 'products',
        title: 'Moderatsiyadagi mahsulotlar',
        url: '/api/admin/products?status=pending',
    },
    {
        id: 'disputes',
        title: 'Ochiq nizolar',
        url: '/api/admin/disputes?status=open',
    },
    {
        id: 'payments',
        title: 'Tasdiq kutilayotgan to‘lovlar',
        url: '/api/admin/payments',
    },
] as const;

function QueueLink({
    href,
    title,
    url,
    help,
    icon: Icon,
}: {
    href: string;
    title: string;
    url: string;
    help: string;
    icon: LucideIcon;
}) {
    const { data, error } =
        useMarketplaceData<Pick<Page<unknown>, 'total'>>(url);

    return (
        <div className="admin-task-row">
            <Link href={href} className="admin-task-link">
                <span className="ma-kpi-icon">
                    <Icon size={17} aria-hidden="true" />
                </span>
                <span>{title}</span>
                <small aria-live="polite">
                    {data ? data.total : error ? '—' : '…'}
                </small>
                <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <AdminInfo label={title} text={help} />
        </div>
    );
}

export function AdminTasks({ access }: { access: AdminAccess }) {
    const visible = queues.filter(({ id }) => access[id]);
    if (!visible.length) return null;

    return (
        <section className="ma-card admin-tasks">
            <h2>
                Ko‘rib chiqish navbati
                <AdminInfo
                    label="Ko‘rib chiqish navbati"
                    text="E’tibor talab qilayotgan yozuvlar sonini ko‘rsatadi. Kerakli qatorni bosib, boshqaruv sahifasiga o‘ting."
                />
            </h2>
            <div>
                {visible.map(({ id, title, url }) => {
                    const section = adminSections.find(
                        (item) => item.id === id,
                    );

                    return (
                        section && (
                            <QueueLink
                                key={id}
                                title={title}
                                url={url}
                                href={adminHref(id)}
                                icon={section.icon}
                                help={section.description}
                            />
                        )
                    );
                })}
            </div>
        </section>
    );
}
