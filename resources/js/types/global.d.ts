import type { MarketplaceNavigation } from '@/lib/marketplace-navigation';
import type { Auth } from '@/types/auth';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            siteProfile: {
                name: string;
                description: string | null;
                contact_phone: string | null;
                contact_email: string | null;
                support_hours: string | null;
                telegram_url: string | null;
                instagram_url: string | null;
                youtube_url: string | null;
            };
            auth: Auth;
            sidebarOpen: boolean;
            sidebarNavigation: MarketplaceNavigation | null;
            [key: string]: unknown;
        };
    }
}
