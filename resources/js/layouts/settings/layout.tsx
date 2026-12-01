import { Link } from '@inertiajs/react';
import { Palette, Settings, ShieldCheck, UserRound } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { PanelHeading } from '@/components/panel-heading';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

const sections = [
    { title: 'Profil', href: edit(), icon: UserRound },
    { title: 'Xavfsizlik', href: editSecurity(), icon: ShieldCheck },
    { title: 'Ko‘rinish', href: editAppearance(), icon: Palette },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="ma-shell ma-pane">
            <div className="ma-content">
                <PanelHeading
                    group="Kabinet"
                    title="Akkaunt sozlamalari"
                    icon={Settings}
                />
                <div className="panel-settings">
                    <nav
                        className="ma-card panel-settings-tabs"
                        aria-label="Akkaunt sozlamalari"
                    >
                        {sections.map(({ href, title, icon: Icon }) => (
                            <Link
                                key={title}
                                href={href}
                                aria-current={
                                    isCurrentOrParentUrl(href)
                                        ? 'page'
                                        : undefined
                                }
                            >
                                <Icon size={18} aria-hidden="true" />
                                {title}
                            </Link>
                        ))}
                    </nav>
                    <section className="ma-card panel-settings-body space-y-10">
                        {children}
                    </section>
                </div>
            </div>
        </div>
    );
}
