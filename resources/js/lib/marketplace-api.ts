import { useEffect, useState } from 'react';

export type Page<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
};

export class MarketplaceValidationError extends Error {
    constructor(public readonly errors: Record<string, string[]>) {
        super(Object.values(errors)[0]?.[0] ?? 'Maydonlarni tekshiring.');
    }
}

export async function marketplaceApi<T>(
    url: string,
    options: {
        method?: 'POST' | 'PUT' | 'DELETE';
        body?: object | FormData;
        signal?: AbortSignal;
    } = {},
): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    const cookie = document.cookie
        .split('; ')
        .find((part) => part.startsWith('XSRF-TOKEN='));
    if (cookie) {
        headers.set('X-XSRF-TOKEN', decodeURIComponent(cookie.slice(11)));
    } else {
        const token = document.querySelector<HTMLMetaElement>(
            'meta[name="csrf-token"]',
        )?.content;
        if (token) headers.set('X-CSRF-TOKEN', token);
    }

    const { body, method, signal } = options;
    if (body && !(body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }
    const response = await fetch(url, {
        method,
        headers,
        signal,
        credentials: 'same-origin',
        body:
            body instanceof FormData
                ? body
                : body
                  ? JSON.stringify(body)
                  : undefined,
    });

    if (response.status === 204) return undefined as T;
    if (response.status === 419) {
        throw new Error('Sessiya muddati tugadi. Sahifani yangilang.');
    }
    if (response.status === 429) {
        const seconds = Number(response.headers.get('Retry-After'));
        throw new Error(
            Number.isSafeInteger(seconds) && seconds > 0
                ? `So‘rovlar limiti oshdi. ${seconds} soniyadan keyin qayta urinib ko‘ring.`
                : 'So‘rovlar limiti oshdi. Biroz kutib, qayta urinib ko‘ring.',
        );
    }

    const result = (await response.json().catch(() => null)) as {
        message?: string;
        errors?: Record<string, string[]>;
    } | null;
    if (!response.ok) {
        if (response.status === 422 && result?.errors) {
            throw new MarketplaceValidationError(result.errors);
        }
        throw new Error(
            Object.values(result?.errors ?? {})[0]?.[0] ??
                result?.message ??
                'So‘rov bajarilmadi.',
        );
    }

    return result as T;
}

export function useMarketplaceData<T>(url: string) {
    const [version, setVersion] = useState(0);
    const key = url + ' ' + version;
    const [state, setState] = useState<{
        key: string;
        data?: T;
        error?: string;
    }>();

    useEffect(() => {
        const controller = new AbortController();

        if (url) {
            void marketplaceApi<T>(url, { signal: controller.signal }).then(
                (data) => setState({ key, data }),
                (error: Error) => {
                    if (!controller.signal.aborted) {
                        setState({ key, error: error.message });
                    }
                },
            );
        }

        return () => controller.abort();
    }, [key, url]);

    return {
        data: state?.key === key ? state.data : undefined,
        error: state?.key === key ? state.error : undefined,
        loading: Boolean(url) && state?.key !== key,
        reload: () => setVersion((previous) => previous + 1),
    };
}

export function useMarketplaceAction() {
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<{ success: boolean; text: string }>();

    async function run(work: () => Promise<void>, success = 'Saqlandi.') {
        setBusy(true);
        setNotice(undefined);

        try {
            await work();
            setNotice({ success: true, text: success });
        } catch (error) {
            setNotice({
                success: false,
                text:
                    error instanceof Error
                        ? error.message
                        : 'So‘rov bajarilmadi.',
            });
        } finally {
            setBusy(false);
        }
    }

    return { busy, notice, run };
}

export const marketplaceStatuses: Record<string, string> = {
    pending: 'Kutilmoqda',
    approved: 'Tasdiqlangan',
    rejected: 'Rad etilgan',
    open: 'Ochiq',
    under_review: 'Ko‘rib chiqilmoqda',
    resolved: 'Hal qilingan',
    awarded: 'Taklif tanlangan',
    accepted: 'Qabul qilingan',
    withdrawn: 'Qaytarib olingan',
    closed: 'Yopilgan',
    cancelled: 'Bekor qilingan',
    escrow_held: 'Eskrouda',
    in_production: 'Ishlab chiqarilmoqda',
    shipped: 'Jo‘natilgan',
    delivered: 'Yetkazilgan',
    disputed: 'Nizoli',
    completed: 'Yakunlangan',
    refunded: 'Qaytarilgan',
};

export function marketplaceMoney(value: string | number, currency: string) {
    return new Intl.NumberFormat('uz-UZ', {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        maximumFractionDigits: 4,
    }).format(Number(value));
}
