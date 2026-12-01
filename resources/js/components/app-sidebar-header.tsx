import { Link, router, usePage } from '@inertiajs/react';
import { Bell, Maximize, Moon, Search, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AdminInfo } from '@/components/admin/admin-info';
import { NavUser } from '@/components/nav-user';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useAppearance } from '@/hooks/use-appearance';
import {
    adminHref,
    panelAccount,
    panelLinks,
} from '@/lib/marketplace-navigation';
import { toUrl } from '@/lib/utils';

export function AppSidebarHeader() {
    const { sidebarNavigation } = usePage().props;
    const { dashboard, admin, analytics, supplier, vendors } =
        panelLinks(sidebarNavigation);
    const hasAdmin = admin.length > 0 || analytics.length > 0;
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const dark = resolvedAppearance === 'dark';
    const input = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const term = query.trim().toLowerCase();
    const links = [
        ...dashboard,
        ...analytics,
        ...admin,
        ...supplier,
        ...vendors.flatMap(({ label, items }) =>
            items.map((item) => ({
                ...item,
                title: `${label} · ${item.title}`,
            })),
        ),
        ...panelAccount,
    ];
    const results = term
        ? links.filter(({ title }) => title.toLowerCase().includes(term))
        : [];
    const alerts = admin.filter(({ href }) =>
        [
            adminHref('kyb'),
            adminHref('products'),
            adminHref('disputes'),
            adminHref('payments'),
        ].includes(href),
    );

    useEffect(() => {
        function focusSearch(event: KeyboardEvent) {
            if (
                (event.ctrlKey || event.metaKey) &&
                event.key.toLowerCase() === 'k'
            ) {
                event.preventDefault();
                input.current?.focus();
            }
        }
        window.addEventListener('keydown', focusSearch);
        return () => window.removeEventListener('keydown', focusSearch);
    }, []);

    function closeSearch() {
        setQuery('');
        setSearchOpen(false);
        input.current?.blur();
    }

    async function toggleFullscreen() {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch {
            toast.error('To‘liq ekran rejimini ochib bo‘lmadi.');
        }
    }

    return (
        <header className="metis-header">
            <div className="metis-header-brand">
                <Link
                    href={dashboard[0]?.href ?? '/'}
                    className="metis-brand"
                    aria-label={
                        dashboard.length
                            ? '222Naturals dashboard'
                            : '222Naturals bosh sahifasi'
                    }
                >
                    <img src="/metis/logo.svg" alt="" width="32" height="32" />
                    <span>222Naturals</span>
                </Link>
                <SidebarTrigger
                    aria-label="Yon menyu"
                    className="metis-header-button"
                />
            </div>
            <form
                className="metis-search"
                role="search"
                onFocus={() => setSearchOpen(true)}
                onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget))
                        setSearchOpen(false);
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') closeSearch();
                }}
                onSubmit={(event) => {
                    event.preventDefault();
                    if (results[0]) {
                        router.visit(toUrl(results[0].href));
                        closeSearch();
                    }
                }}
            >
                <input
                    ref={input}
                    type="search"
                    aria-label="Panel bo‘limlarini qidirish"
                    placeholder="Qidirish… (Ctrl+K)"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                />
                <Search size={17} aria-hidden="true" />
                {hasAdmin && (
                    <AdminInfo
                        label="Panel qidiruvi"
                        text="Bo‘lim nomini yozib, kerakli sahifani toping. Ctrl+K qidiruv maydoniga o‘tkazadi."
                    />
                )}
                {searchOpen && term && (
                    <div className="metis-search-results">
                        {results.length ? (
                            results.map(({ title, icon: Icon, href }) => (
                                <Link
                                    href={href}
                                    key={toUrl(href)}
                                    onSuccess={closeSearch}
                                >
                                    {Icon && (
                                        <Icon size={16} aria-hidden="true" />
                                    )}
                                    {title}
                                </Link>
                            ))
                        ) : (
                            <p role="status">Bo‘lim topilmadi.</p>
                        )}
                    </div>
                )}
            </form>
            <div className="metis-header-tools">
                <button
                    type="button"
                    className="metis-header-button"
                    aria-label={
                        dark
                            ? 'Yorug‘ rejimga o‘tish'
                            : 'Qorong‘i rejimga o‘tish'
                    }
                    onClick={() => updateAppearance(dark ? 'light' : 'dark')}
                >
                    {dark ? (
                        <Moon size={17} aria-hidden="true" />
                    ) : (
                        <Sun size={17} aria-hidden="true" />
                    )}
                </button>
                {typeof document !== 'undefined' &&
                    document.fullscreenEnabled && (
                        <button
                            type="button"
                            className="metis-header-button metis-fullscreen"
                            aria-label="To‘liq ekran"
                            onClick={() => void toggleFullscreen()}
                        >
                            <Maximize size={17} aria-hidden="true" />
                        </button>
                    )}
                {!!alerts.length && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="metis-header-button"
                                aria-label="Ko‘rib chiqish navbati"
                            >
                                <Bell size={17} aria-hidden="true" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>
                                Ko‘rib chiqish navbati
                            </DropdownMenuLabel>
                            {alerts.map(({ title, href }) => (
                                <DropdownMenuItem key={href} asChild>
                                    <Link href={href}>{title}</Link>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
                <NavUser />
                {hasAdmin && (
                    <AdminInfo
                        label="Panel asboblari"
                        text="Ko‘rinish rejimini o‘zgartiring, ko‘rib chiqish navbatini oching yoki akkauntingizni boshqaring."
                    />
                )}
            </div>
        </header>
    );
}
