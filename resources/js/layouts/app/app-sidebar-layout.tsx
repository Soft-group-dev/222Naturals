import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import type { AppLayoutProps } from '@/types';
import '../../../css/marketplace-admin.css';
import '../../../css/panel.css';
import '../../../css/admin-workspace.css';
import '../../../css/analytics.css';

export default function AppSidebarLayout({ children }: AppLayoutProps) {
    return (
        <AppShell variant="sidebar">
            <AppSidebarHeader />
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className="panel-frame min-w-0 overflow-x-clip text-foreground"
            >
                {children}
                <footer className="metis-footer">
                    <span>© 222Naturals</span>
                    <a href="/metis/LICENSE.md">Metis · MIT</a>
                </footer>
            </AppContent>
        </AppShell>
    );
}
