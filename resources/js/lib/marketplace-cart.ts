import type { CartEntry } from '@/components/MarketplaceApp';

const cartKey = '222naturals_cart';

export function readMarketplaceCart(): CartEntry[] {
    if (typeof window === 'undefined') return [];

    try {
        const cart: unknown = JSON.parse(localStorage.getItem(cartKey) ?? '[]');
        if (!Array.isArray(cart)) return [];

        return cart.filter((entry: CartEntry) => {
            const id = entry?.item?.id;

            // The retired sample catalog used IDs 1–10 and had no supplier SKU.
            return (
                Boolean(entry?.sku) ||
                typeof id !== 'number' ||
                id < 1 ||
                id > 10
            );
        });
    } catch {
        return [];
    }
}

export function writeMarketplaceCart(cart: CartEntry[]) {
    localStorage.setItem(cartKey, JSON.stringify(cart));
}

export function addMarketplaceCartItem(entry: CartEntry) {
    const cart = readMarketplaceCart();
    const existing = cart.find(({ uid }) => uid === entry.uid);
    const quantity = (existing?.qty ?? 0) + entry.qty;
    if (entry.sku && quantity > entry.sku.stock) {
        throw new Error('Tanlangan miqdor uchun zaxira yetarli emas.');
    }

    const next = { ...entry, qty: quantity };
    writeMarketplaceCart(
        existing
            ? cart.map((line) => (line.uid === next.uid ? next : line))
            : [...cart, next],
    );
}
