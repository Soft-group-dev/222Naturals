import { Link, usePage } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { AdminInfo } from '@/components/admin/admin-info';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { toUrl } from '@/lib/utils';
import type { NavItem } from '@/types';

export function NavMain({
    items,
    label,
    icon: Icon,
    help,
}: { items: NavItem[] } & (
    | { label: string; icon: LucideIcon; help?: string }
    | { label?: undefined; icon?: undefined; help?: undefined }
)) {
    const current = new URL(usePage().url, 'http://localhost');
    current.searchParams.sort();
    const location = current.pathname + current.search;
    const { isMobile, setOpenMobile } = useSidebar();
    const [preference, setPreference] = useState<{
        location: string;
        open: boolean;
    }>();

    function isCurrent(href: NavItem['href']): boolean {
        const target = new URL(toUrl(href), current.origin);
        target.searchParams.sort();
        return (
            target.pathname === current.pathname &&
            target.search === current.search
        );
    }

    const active = items.some(({ href }) => isCurrent(href));
    const open = preference?.location === location ? preference.open : active;
    const links = (
        <SidebarMenu className={Icon ? 'metis-submenu' : 'metis-menu'}>
            {items.map((item) => {
                const selected = isCurrent(item.href);
                return (
                    <SidebarMenuItem
                        key={toUrl(item.href)}
                        className={item.help ? 'panel-nav-help' : undefined}
                    >
                        <SidebarMenuButton
                            asChild
                            className="panel-nav-link"
                            isActive={selected}
                            tooltip={
                                item.help
                                    ? `${item.title}. ${item.help}`
                                    : item.title
                            }
                        >
                            <Link
                                href={item.href}
                                aria-current={selected ? 'page' : undefined}
                                onSuccess={() => {
                                    if (isMobile) setOpenMobile(false);
                                }}
                            >
                                {item.icon && <item.icon aria-hidden="true" />}
                                <span>{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                        {item.help && (
                            <AdminInfo label={item.title} text={item.help} />
                        )}
                    </SidebarMenuItem>
                );
            })}
        </SidebarMenu>
    );

    if (!Icon) return <SidebarGroup className="p-0">{links}</SidebarGroup>;

    return (
        <SidebarGroup className="p-0">
            <Collapsible
                open={open}
                onOpenChange={(next) => setPreference({ location, open: next })}
            >
                <div className={help ? 'panel-nav-help' : undefined}>
                    <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                            type="button"
                            aria-label={label}
                            tooltip={help ? `${label}. ${help}` : label}
                            className="panel-nav-group"
                        >
                            <Icon aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:hidden">
                                {label}
                            </span>
                            <ChevronDown
                                aria-hidden="true"
                                className={`size-3.5 opacity-60 transition-transform group-data-[collapsible=icon]:hidden motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
                            />
                        </SidebarMenuButton>
                    </CollapsibleTrigger>
                    {help && <AdminInfo label={label} text={help} />}
                </div>
                <CollapsibleContent>{links}</CollapsibleContent>
            </Collapsible>
        </SidebarGroup>
    );
}
