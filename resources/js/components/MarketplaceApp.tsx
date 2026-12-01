'use client';

import { Head, Link, router, usePage } from '@inertiajs/react';
import { LogOut, Mail } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Feedback, Pagination } from '@/components/admin/shared';
import type { SearchFilters } from '@/components/marketplace/catalog-filters-form';
import CatalogSearchResults from '@/components/marketplace/catalog-search-results';
import type { SearchSort } from '@/components/marketplace/catalog-search-results';
import CheckoutPage from '@/components/marketplace/checkout-page';
import { CatalogProductCard } from '@/components/marketplace/live-orders';
import type { CatalogProduct } from '@/components/marketplace/live-orders';
import { sanitizeCatalogHtml } from '@/lib/catalog-html';
import { useLocationPackage } from '@/lib/location-package';
import { marketplaceMoney, useMarketplaceData } from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';
import {
    readMarketplaceCart,
    writeMarketplaceCart,
} from '@/lib/marketplace-cart';
import { logout } from '@/routes';

type Kind = 'physical' | 'digital' | 'service';
type TabKind = 'all' | Kind;
type CategoryId =
    | 'all'
    | 'care'
    | 'health'
    | 'home'
    | 'courses'
    | 'experts'
    | 'sale';
type SortKey = 'popular' | 'price_asc' | 'price_desc' | 'newest';

export type ProductOptionValue = {
    label: string;
    priceDelta?: number;
};

export type ProductOptionGroup = {
    name: string;
    values: ProductOptionValue[];
};

export type ProductAttribute = {
    key: string;
    value: string;
};

type Item = {
    id: number;
    kind: Kind;
    category: CategoryId;
    title: string;
    maker: string;
    price: number;
    oldPrice?: number;
    image: string;
    tag: string;
    rating: string;
    desc: string;
    specs: string[];
    optionGroups?: ProductOptionGroup[];
    attributes?: ProductAttribute[];
};

export type CartEntry = {
    uid: string;
    item: Item;
    qty: number;
    selected: boolean;
    bookingSlot?: string;
    selectedOptions?: Record<string, string>;
    unitPrice?: number;
    sku?: { id: number; currency: string; stock: number };
};

const photos = {
    serum: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&q=85',
    care: 'https://images.unsplash.com/photo-1718490953028-021d352b14fd?auto=format&fit=crop&w=1200&q=85',
    massage:
        'https://images.unsplash.com/photo-1598901986949-f593ff2a31a6?auto=format&fit=crop&w=1200&q=85',
    spa: 'https://images.unsplash.com/photo-1696841212541-449ca29397cc?auto=format&fit=crop&w=1200&q=85',
};

const tabs: { id: TabKind; label: string; short: string; icon: string }[] = [
    { id: 'all', label: 'Barchasi', short: 'Barchasi', icon: 'grid' },
    {
        id: 'physical',
        label: 'Fizik mahsulotlar',
        short: 'Mahsulotlar',
        icon: 'bag',
    },
    {
        id: 'digital',
        label: 'Raqamli mahsulotlar',
        short: 'Raqamli',
        icon: 'download',
    },
    { id: 'service', label: 'Xizmatlar', short: 'Xizmatlar', icon: 'calendar' },
];

const categories: {
    id: CategoryId;
    label: string;
    icon: string;
    tab?: TabKind;
    isSale?: boolean;
}[] = [
    { id: 'all', label: 'Barcha kategoriyalar', icon: 'grid', tab: 'all' },
    { id: 'care', label: 'Parvarish', icon: 'sparkle' },
    { id: 'health', label: 'Salomatlik', icon: 'heart' },
    { id: 'home', label: 'Uy uchun', icon: 'home' },
    { id: 'courses', label: 'Raqamli kurslar', icon: 'play', tab: 'digital' },
    { id: 'experts', label: 'Mutaxassislar', icon: 'users', tab: 'service' },
    { id: 'sale', label: 'Chegirmalar', icon: 'tag', isSale: true },
];

const months = [
    { name: 'Oktabr 2026', days: 31 },
    { name: 'Noyabr 2026', days: 30 },
    { name: 'Dekabr 2026', days: 31 },
];

const sortOptions: { id: SortKey; label: string }[] = [
    { id: 'popular', label: 'Ommabop' },
    { id: 'price_asc', label: 'Arzonroq' },
    { id: 'price_desc', label: 'Qimmatroq' },
    { id: 'newest', label: 'Yangi' },
];

const heroSlides = [
    {
        image: photos.serum,
        alt: 'Tabiiy o‘simlik serumi',
        eyebrow: 'HAFTA TANLOVI',
        title: 'Tabiiy parvarish — yangi odatingiz',
        body: 'Saralangan organik mahsulotlarga 20% gacha chegirma.',
        cta: 'Xarid qilish',
        theme: 'sage',
        targetTab: 'physical' as TabKind,
    },
    {
        image: photos.care,
        alt: 'Tabiiy parvarish kolleksiyasi',
        eyebrow: 'YANGI KOLLEKSIYA',
        title: 'Go‘zallik tabiatdan boshlanadi',
        body: 'Mahalliy brendlardan nafis parvarish to‘plamlari.',
        cta: 'Kolleksiyani ko‘rish',
        theme: 'peach',
        targetTab: 'all' as TabKind,
    },
    {
        image: photos.massage,
        alt: 'Sog‘lomlashtiruvchi massaj',
        eyebrow: 'XIZMATLAR',
        title: 'O‘zingiz uchun vaqt ajrating',
        body: 'Eng yaxshi wellness mutaxassislarini bir joyda toping.',
        cta: 'Xizmat band qilish',
        theme: 'sand',
        targetTab: 'service' as TabKind,
    },
];

function Icon({ name, size = 20 }: { name: string; size?: number }) {
    const paths: Record<string, React.ReactNode> = {
        search: (
            <>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
            </>
        ),
        bag: (
            <>
                <path d="M6 8h12l1 13H5L6 8Z" />
                <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </>
        ),
        arrow: (
            <>
                <path d="M5 12h14M14 7l5 5-5 5" />
            </>
        ),
        plus: <path d="M12 5v14M5 12h14" />,
        minus: <path d="M5 12h14" />,
        close: <path d="m6 6 12 12M18 6 6 18" />,
        star: (
            <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
        ),
        check: <path d="m5 12 4 4L19 6" />,
        chevron: <path d="m9 18 6-6-6-6" />,
        chevronDown: <path d="m6 9 6 6 6-6" />,
        trash: (
            <>
                <path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14" />
            </>
        ),
        download: (
            <>
                <path d="M12 3v12m-5-5 5 5 5-5M5 21h14" />
            </>
        ),
        calendar: (
            <>
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M8 3v4m8-4v4M3 10h18" />
            </>
        ),
        user: (
            <>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c.7-4 3.4-6 8-6s7.3 2 8 6" />
            </>
        ),
        pin: (
            <>
                <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="2" />
            </>
        ),
        leaf: (
            <path d="M20 4C11 4 5 8 5 15c0 3 2 5 5 5 7 0 10-8 10-16ZM4 21c2-5 6-8 11-11" />
        ),
        menu: <path d="M4 8h16M4 16h16" />,
        grid: (
            <>
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </>
        ),
        sparkle: (
            <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
        ),
        heart: (
            <path d="M19.5 12.6 12 20l-7.5-7.4a5 5 0 0 1 7.1-7l.4.4.4-.4a5 5 0 0 1 7.1 7Z" />
        ),
        home: (
            <>
                <path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V10Z" />
                <path d="M9 21v-6h6v6" />
            </>
        ),
        play: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="m10 8 6 4-6 4V8Z" />
            </>
        ),
        users: (
            <>
                <circle cx="9" cy="7" r="4" />
                <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
                <path d="M16 3.1a4 4 0 0 1 0 7.8M21 21v-2a4 4 0 0 0-3-3.9" />
            </>
        ),
        tag: (
            <>
                <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z" />
                <circle cx="7" cy="7" r="1.5" />
            </>
        ),
        phone: (
            <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9Z" />
        ),
        clock: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 3" />
            </>
        ),
        shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
        card: (
            <>
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <path d="M2 10h20" />
            </>
        ),
        telegram: <path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" />,
        instagram: (
            <>
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" />
            </>
        ),
        youtube: (
            <>
                <rect x="2" y="5" width="20" height="14" rx="4" />
                <path d="m10 9 5 3-5 3V9Z" />
            </>
        ),
    };
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {paths[name]}
        </svg>
    );
}

function BrandLogo({
    name,
}: {
    name:
        | 'Payme'
        | 'Click'
        | 'Uzum'
        | 'Uzcard'
        | 'Humo'
        | 'Telegram'
        | 'Instagram'
        | 'YouTube';
}) {
    switch (name) {
        case 'Payme':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M5 18V6h5.2c2.8 0 4.6 1.5 4.6 3.9 0 2.5-1.8 4-4.6 4H7.8V18H5Zm2.8-6.8h2c1.2 0 1.9-.6 1.9-1.7 0-1-.7-1.6-1.9-1.6h-2v3.3Z"
                        fill="#00CCCC"
                    />
                    <circle cx="17.5" cy="16" r="2.2" fill="#00CCCC" />
                </svg>
            );
        case 'Click':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <circle
                        cx="12"
                        cy="12"
                        r="8.5"
                        stroke="#0088FF"
                        strokeWidth="2.8"
                    />
                    <circle cx="12" cy="12" r="3.6" fill="#00E5FF" />
                </svg>
            );
        case 'Uzum':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="10" fill="#7000FF" />
                    <path
                        d="M8 7.5v5.2c0 2.3 1.6 3.8 4 3.8s4-1.5 4-3.8V7.5h-2.3v5.1c0 1.1-.7 1.8-1.7 1.8s-1.7-.7-1.7-1.8V7.5H8Z"
                        fill="#fff"
                    />
                </svg>
            );
        case 'Uzcard':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M4 13a8 8 0 0 1 16 0"
                        stroke="#00A859"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                    />
                    <path
                        d="M7 17h10"
                        stroke="#F58220"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                    />
                    <circle cx="12" cy="12" r="2.5" fill="#3898FF" />
                </svg>
            );
        case 'Humo':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M4 16c3.2-4.5 7-6 15-6.5-3.8 3.2-5.6 6-6.8 9.5-2.2-2-4.8-2.8-8.2-3Z"
                        fill="#FF9900"
                    />
                    <circle cx="16.5" cy="6.5" r="2.2" fill="#00CCCC" />
                </svg>
            );
        case 'Telegram':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="m21.5 4.2-3.2 15.3c-.2 1-.9 1.3-1.7.8l-4.7-3.5-2.2 2.1c-.3.3-.5.5-1 .5l.3-4.8 8.7-7.9c.4-.3-.1-.5-.6-.2L6.4 13.2l-4.6-1.5c-1-.3-1-1 .2-1.5l18-7c.8-.3 1.6.2 1.5 1Z"
                        fill="#2AABEE"
                    />
                </svg>
            );
        case 'Instagram':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <rect
                        x="3"
                        y="3"
                        width="18"
                        height="18"
                        rx="5"
                        stroke="#E1306C"
                        strokeWidth="2.2"
                    />
                    <circle
                        cx="12"
                        cy="12"
                        r="4"
                        stroke="#F77737"
                        strokeWidth="2.2"
                    />
                    <circle cx="17.5" cy="6.5" r="1.3" fill="#E1306C" />
                </svg>
            );
        case 'YouTube':
            return (
                <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 5 12 5 12 5s-6 0-7.7.3a2.7 2.7 0 0 0-1.9 1.9C2 9 2 12 2 12s0 3 .4 4.8a2.7 2.7 0 0 0 1.9 1.9C6 19 12 19 12 19s6 0 7.7-.3a2.7 2.7 0 0 0 1.9-1.9C22 15 22 12 22 12s0-3-.4-4.8Z"
                        fill="#FF0000"
                    />
                    <path d="m10 9 5.5 3-5.5 3V9Z" fill="#fff" />
                </svg>
            );
    }
}

const money = (n: number) => `${new Intl.NumberFormat('uz-UZ').format(n)} so‘m`;

function ProductCard({
    item,
    onOpen,
    onAction,
}: {
    item: Item;
    onOpen: () => void;
    onAction?: () => void;
}) {
    return (
        <article className="product-card">
            <div className="card-image">
                <img src={item.image} alt="" />
                <span className="tag">{item.tag}</span>
            </div>
            <div className="card-copy">
                <div className="meta">
                    <span>{item.maker}</span>
                    {item.kind !== 'service' && (
                        <span className="card-rating">
                            <Icon name="star" size={13} />
                            {item.rating}
                        </span>
                    )}
                </div>
                <h3>
                    <Link
                        className="product-card-link"
                        href={`/product/${item.id}`}
                        preserveState
                        onSuccess={onOpen}
                    >
                        {item.title}
                    </Link>
                </h3>
                <div className="card-bottom">
                    <div className="price-stack">
                        <strong>{money(item.price)}</strong>
                        {item.oldPrice && <del>{money(item.oldPrice)}</del>}
                    </div>
                    {onAction && (
                        <button
                            type="button"
                            className="add-button"
                            onClick={onAction}
                            aria-label={
                                item.kind === 'service'
                                    ? 'Band qilish'
                                    : 'Savatga qo‘shish'
                            }
                        >
                            {item.kind === 'service' ? (
                                <Icon name="calendar" size={18} />
                            ) : (
                                <Icon name="plus" size={18} />
                            )}
                            <span
                                className="search-card-action-label"
                                aria-hidden="true"
                            >
                                {item.kind === 'service'
                                    ? 'Band qilish'
                                    : 'Savatga qo‘shish'}
                            </span>
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
}

export default function App({
    user,
    canAccessDashboard = false,
    canBuy = false,
    canSample = false,
}: {
    user?: { name: string; email?: string } | null;
    canAccessDashboard?: boolean;
    canBuy?: boolean;
    canSample?: boolean;
}) {
    const accountHref = user
        ? canAccessDashboard
            ? '/dashboard'
            : null
        : '/login';
    const { url, props } = usePage<{ catalogCategories?: string[] }>();
    const { siteProfile } = props;
    const brandName =
        siteProfile.name === '222Naturals' ? (
            <>
                222<span>Naturals</span>
            </>
        ) : (
            siteProfile.name
        );
    const socialLinks = [
        ['Telegram', siteProfile.telegram_url],
        ['Instagram', siteProfile.instagram_url],
        ['YouTube', siteProfile.youtube_url],
    ] as const;
    const { pathname, searchParams } = new URL(url, 'http://localhost');
    const isSearchPage = pathname === '/search';
    const requestedReview = searchParams.get('review') ?? '';
    const returningToCatalog = /^catalog-[1-9][0-9]{0,17}$/.test(
        requestedReview,
    );
    const requestedPage = searchParams.get('page') ?? '';
    const page = isSearchPage
        ? 'search'
        : pathname === '/cart'
          ? 'cart'
          : pathname === '/checkout'
            ? 'checkout'
            : pathname.startsWith('/product/')
              ? 'product'
              : 'home';
    const selectedProductId =
        page === 'product' ? Number(pathname.slice('/product/'.length)) : 1;
    const [detailQty, setDetailQty] = useState<number>(1);
    const [active, setActive] = useState<TabKind>(
        () =>
            (returningToCatalog &&
                tabs.find((tab) => tab.id === searchParams.get('kind'))?.id) ||
            'all',
    );
    const [activeCategory, setActiveCategory] = useState<CategoryId>(
        () =>
            (returningToCatalog &&
                categories.find(
                    (cat) => cat.id === searchParams.get('category'),
                )?.id) ||
            'all',
    );
    const [sortBy, setSortBy] = useState<SortKey>('popular');
    const [sortOpen, setSortOpen] = useState(false);
    const [searchSort, setSearchSort] = useState<SearchSort>('default');
    const localCatalogSort = isSearchPage ? 'popular' : sortBy;
    const {
        locationNames: cities,
        city,
        detecting: detectingCity,
        selectLocation: selectCity,
        detectLocation: detectRegion,
    } = useLocationPackage();
    const regionLabel = detectingCity ? 'Aniqlanmoqda...' : city || 'Hudud';
    const [cityOpen, setCityOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
    const searchInput = useRef<HTMLInputElement>(null);
    const searchToggle = useRef<HTMLButtonElement>(null);

    const [cart, setCart] = useState(readMarketplaceCart);

    const [quick, setQuick] = useState<Item | null>(null);
    const [booking, setBooking] = useState<Item | null>(null);
    const searchQuery =
        isSearchPage || returningToCatalog
            ? (searchParams.get('q') ?? '').trim().slice(0, 100)
            : '';
    const searchKind =
        tabs.find((tab) => tab.id === searchParams.get('kind'))?.id ?? 'all';
    const searchCategory = (searchParams.get('category') ?? '')
        .trim()
        .slice(0, 40);
    const catalogKind = isSearchPage ? searchKind : active;
    const catalogCategory = isSearchPage
        ? searchCategory || 'all'
        : activeCategory;
    const priceBound = (name: 'min_price' | 'max_price') => {
        const value = searchParams.get(name) ?? '';
        return isSearchPage && /^[0-9]{1,12}$/.test(value)
            ? String(Number(value))
            : undefined;
    };
    const minPrice = priceBound('min_price');
    const maxPrice = priceBound('max_price');
    const catalogFilters: SearchFilters = {
        q: searchQuery,
        ...(catalogKind !== 'all' && { kind: catalogKind }),
        ...(catalogCategory !== 'all' && { category: catalogCategory }),
        ...(minPrice !== undefined && { min_price: minPrice }),
        ...(maxPrice !== undefined && { max_price: maxPrice }),
    };
    const catalogParams = new URLSearchParams(Object.entries(catalogFilters));
    const catalogKey = catalogParams.toString();
    const pageFromUrl = /^[1-9][0-9]{0,8}$/.test(requestedPage)
        ? Number(requestedPage)
        : 1;
    const [catalogPaging, setCatalogPaging] = useState(() => ({
        key: catalogKey,
        page: returningToCatalog && !isSearchPage ? pageFromUrl : 1,
    }));
    const catalogPage = isSearchPage
        ? pageFromUrl
        : catalogPaging.key === catalogKey
          ? catalogPaging.page
          : 1;
    catalogParams.set('page', String(catalogPage));
    const catalog = useMarketplaceData<Page<CatalogProduct>>(
        (page === 'home' || isSearchPage) && catalogCategory !== 'sale'
            ? `/api/marketplace/catalog?${catalogParams}`
            : '',
    );
    const liveProducts = catalog.data?.data ?? [];
    const [monthIdx, setMonthIdx] = useState(0);
    const [date, setDate] = useState(14);
    const [time, setTime] = useState('14:00');
    const [heroSlide, setHeroSlide] = useState(0);
    const [dragStart, setDragStart] = useState<number | null>(null);

    const [promoInput, setPromoInput] = useState('');
    const [promoApplied, setPromoApplied] = useState(false);

    useEffect(() => {
        try {
            writeMarketplaceCart(cart);
        } catch {}
    }, [cart]);

    useEffect(() => {
        if (mobileSearchOpen) searchInput.current?.focus();
    }, [mobileSearchOpen]);

    useEffect(() => {
        const keys = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                if (searchInput.current?.getClientRects().length)
                    searchInput.current.focus();
                else setMobileSearchOpen(true);
            }
            if (e.key === 'Escape') {
                if (mobileSearchOpen) searchToggle.current?.focus();
                setMobileSearchOpen(false);
                setQuick(null);
                setBooking(null);
                setCityOpen(false);
                setSortOpen(false);
                setMobileMenuOpen(false);
            }
        };
        addEventListener('keydown', keys);
        return () => {
            removeEventListener('keydown', keys);
        };
    }, [mobileSearchOpen]);

    const [allItems, setAllItems] = useState<Item[] | null>(null);

    useEffect(() => {
        try {
            const phys = JSON.parse(
                localStorage.getItem('222naturals_catalog_physical') || '[]',
            );
            const dig = JSON.parse(
                localStorage.getItem('222naturals_catalog_digital') || '[]',
            );
            const srv = JSON.parse(
                localStorage.getItem('222naturals_catalog_service') || '[]',
            );
            const customMapped: Item[] = [
                ...phys.map((p: any) => ({
                    id: p.id,
                    kind: 'physical' as const,
                    category: (p.category || 'care') as CategoryId,
                    title: p.title,
                    maker: p.vendor || '222Naturals',
                    price: Number(p.price) || 0,
                    image: p.image || photos.serum,
                    tag: p.tag || 'Yangi',
                    rating: '5.0',
                    desc:
                        p.description ||
                        `${p.vendor || '222Naturals'} tomonidan taqdim etilgan tabiiy mahsulot.`,
                    specs:
                        Array.isArray(p.specs) && p.specs.length
                            ? p.specs
                            : [
                                  p.warehouse || city,
                                  `${p.stock ?? 0} dona mavjud`,
                              ],
                    optionGroups: Array.isArray(p.optionGroups)
                        ? p.optionGroups
                        : [],
                    attributes: Array.isArray(p.attributes) ? p.attributes : [],
                })),
                ...dig.map((d: any) => ({
                    id: d.id,
                    kind: 'digital' as const,
                    category: (d.category || 'courses') as CategoryId,
                    title: d.title,
                    maker: d.vendor || '222Naturals',
                    price: Number(d.price) || 0,
                    image: d.image || photos.spa,
                    tag: d.format || 'Raqamli',
                    rating: '5.0',
                    desc:
                        d.description ||
                        `${d.vendor || '222Naturals'} tomonidan tayyorlangan raqamli dastur.`,
                    specs:
                        Array.isArray(d.specs) && d.specs.length
                            ? d.specs
                            : [d.format || 'Raqamli', d.fileSize || 'Yuklama'],
                    optionGroups: Array.isArray(d.optionGroups)
                        ? d.optionGroups
                        : [],
                    attributes: Array.isArray(d.attributes) ? d.attributes : [],
                })),
                ...srv.map((s: any) => ({
                    id: s.id,
                    kind: 'service' as const,
                    category: (s.category || 'experts') as CategoryId,
                    title: s.title,
                    maker: s.specialist || '222Naturals',
                    price: Number(s.price) || 0,
                    image: s.image || photos.massage,
                    tag: s.duration || '60 daqiqa',
                    rating: '5.0',
                    desc:
                        s.description ||
                        `${s.specialist || 'Mutaxassis'} bilan individual seans.`,
                    specs:
                        Array.isArray(s.specs) && s.specs.length
                            ? s.specs
                            : [
                                  s.duration || '60 daqiqa',
                                  s.mode || 'Onlayn / Offline',
                              ],
                    optionGroups: Array.isArray(s.optionGroups)
                        ? s.optionGroups
                        : [],
                    attributes: Array.isArray(s.attributes) ? s.attributes : [],
                })),
            ];
            setAllItems(customMapped);
        } catch {
            setAllItems([]);
        }
    }, []);

    const visible = useMemo(() => {
        const min = minPrice === undefined ? -Infinity : Number(minPrice);
        const max = maxPrice === undefined ? Infinity : Number(maxPrice);
        let list = (allItems ?? []).filter((i) => {
            if (catalogKind !== 'all' && i.kind !== catalogKind) return false;
            if (
                catalogCategory === 'sale'
                    ? !i.oldPrice
                    : catalogCategory !== 'all' &&
                      i.category !== catalogCategory
            )
                return false;
            if (i.price < min || i.price > max) return false;
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                return (
                    i.title.toLowerCase().includes(q) ||
                    i.maker.toLowerCase().includes(q) ||
                    i.tag.toLowerCase().includes(q)
                );
            }
            return true;
        });

        if (localCatalogSort === 'price_asc')
            list = [...list].sort((a, b) => a.price - b.price);
        else if (localCatalogSort === 'price_desc')
            list = [...list].sort((a, b) => b.price - a.price);
        else if (localCatalogSort === 'popular')
            list = [...list].sort(
                (a, b) => parseFloat(b.rating) - parseFloat(a.rating),
            );
        else if (localCatalogSort === 'newest')
            list = [...list].sort((a, b) => b.id - a.id);

        return list;
    }, [
        allItems,
        catalogKind,
        catalogCategory,
        minPrice,
        maxPrice,
        localCatalogSort,
        searchQuery,
    ]);
    const visibleOnPage = isSearchPage && catalogPage > 1 ? [] : visible;

    const getEntryUnitPrice = (entry: CartEntry) =>
        entry.unitPrice ?? entry.item.price;

    const cartCount = useMemo(
        () => cart.reduce((sum, entry) => sum + entry.qty, 0),
        [cart],
    );
    const selectedCart = useMemo(
        () => cart.filter((entry) => entry.selected),
        [cart],
    );
    const hasLiveItems = selectedCart.some((entry) => entry.sku);
    const cartAmounts = new Map<string, number>();
    for (const entry of selectedCart) {
        const currency = entry.sku?.currency ?? 'UZS';
        cartAmounts.set(
            currency,
            (cartAmounts.get(currency) ?? 0) +
                getEntryUnitPrice(entry) * entry.qty,
        );
    }
    const subtotal = useMemo(
        () =>
            selectedCart.reduce(
                (sum, entry) => sum + getEntryUnitPrice(entry) * entry.qty,
                0,
            ),
        [selectedCart],
    );
    const discount =
        promoApplied && !hasLiveItems ? Math.round(subtotal * 0.1) : 0;
    const hasPhysical = useMemo(
        () => selectedCart.some((entry) => entry.item.kind === 'physical'),
        [selectedCart],
    );
    const shipping = useMemo(() => {
        if (!selectedCart.length || !hasPhysical) return 0;
        return subtotal - discount >= 300000 ? 0 : 25000;
    }, [selectedCart.length, hasPhysical, subtotal, discount]);
    const total = Math.max(0, subtotal - discount + shipping);

    const getDefaultOptions = (item: Item): Record<string, string> => {
        const defaults: Record<string, string> = {};
        item.optionGroups?.forEach((g) => {
            if (g.values.length > 0) defaults[g.name] = g.values[0].label;
        });
        return defaults;
    };

    const resolveItemPrice = (
        item: Item,
        chosen?: Record<string, string>,
    ): number => {
        let total = item.price;
        if (!chosen || !item.optionGroups) return total;
        item.optionGroups.forEach((group) => {
            const sel = chosen[group.name];
            const found = group.values.find((v) => v.label === sel);
            if (found?.priceDelta) total += found.priceDelta;
        });
        return Math.max(0, total);
    };

    const add = (
        item: Item,
        bookingSlot?: string,
        count = 1,
        customOptions?: Record<string, string>,
    ) => {
        const selectedOptions = customOptions ?? getDefaultOptions(item);
        const unitPrice = resolveItemPrice(item, selectedOptions);
        const optKey = Object.entries(selectedOptions)
            .map(([k, v]) => `${k}:${v}`)
            .join('|');
        const uid = `${item.id}-${bookingSlot || 'std'}-${optKey || 'base'}`;
        setCart((prev) => {
            const existing = prev.find((e) => e.uid === uid);
            if (existing) {
                return prev.map((e) =>
                    e.uid === uid
                        ? { ...e, qty: e.qty + count, selected: true }
                        : e,
                );
            }
            return [
                ...prev,
                {
                    uid,
                    item,
                    qty: count,
                    selected: true,
                    bookingSlot,
                    selectedOptions,
                    unitPrice,
                },
            ];
        });
    };

    const currentProduct = useMemo(
        () => allItems?.find((i) => i.id === selectedProductId),
        [allItems, selectedProductId],
    );
    const relatedProducts = useMemo(() => {
        if (!allItems || !currentProduct) return [];
        return allItems
            .filter(
                (i) =>
                    i.id !== currentProduct.id &&
                    (i.kind === currentProduct.kind ||
                        i.category === currentProduct.category),
            )
            .slice(0, 5);
    }, [allItems, currentProduct]);

    const [detailOptions, setDetailOptions] = useState<Record<string, string>>(
        {},
    );

    useEffect(() => {
        setDetailOptions(
            currentProduct ? getDefaultOptions(currentProduct) : {},
        );
    }, [currentProduct]);

    const detailUnitPrice = useMemo(
        () =>
            currentProduct
                ? resolveItemPrice(currentProduct, detailOptions)
                : 0,
        [currentProduct, detailOptions],
    );

    const prepareProduct = (item: Item) => {
        setDetailOptions(getDefaultOptions(item));
        setDetailQty(1);
        setMobileMenuOpen(false);
    };

    const updateQty = (uid: string, delta: number) => {
        setCart((prev) =>
            prev
                .map((entry) =>
                    entry.uid === uid
                        ? {
                              ...entry,
                              qty: Math.min(
                                  entry.qty + delta,
                                  entry.sku?.stock ?? Infinity,
                              ),
                          }
                        : entry,
                )
                .filter((entry) => entry.qty > 0),
        );
    };

    const removeEntry = (uid: string) => {
        setCart((prev) => prev.filter((e) => e.uid !== uid));
    };

    const toggleSelectAll = (checked: boolean) => {
        setCart((prev) => prev.map((e) => ({ ...e, selected: checked })));
    };

    const navigate = (next: 'home' | 'cart' | 'checkout', section?: 'shop') => {
        if (next === 'checkout') {
            location.assign('/checkout');
            return;
        }
        const destination = section
            ? `/#${section}`
            : next === 'home'
              ? '/'
              : '/cart';
        router.push({ url: destination, preserveState: true });
        setMobileMenuOpen(false);
    };

    const showCatalog = () => {
        if (page === 'home') {
            document.getElementById('shop')?.scrollIntoView();
        } else {
            navigate('home', 'shop');
        }
    };

    const applySearch = (filters: SearchFilters, nextPage = 1) => {
        const params = new URLSearchParams();
        for (const [name, value] of Object.entries(filters)) {
            if (value) params.set(name, value);
        }
        if (nextPage > 1) params.set('page', String(nextPage));
        router.visit(params.size ? `/search?${params}` : '/search', {
            preserveState: true,
        });
    };

    const resetHomeCatalog = () => {
        setActive('all');
        setActiveCategory('all');
        if (returningToCatalog) navigate('home', 'shop');
    };

    const selectCategory = (cat: (typeof categories)[number]) => {
        setMobileMenuOpen(false);
        if (isSearchPage) {
            applySearch({
                ...catalogFilters,
                category: cat.id === 'all' ? undefined : cat.id,
                kind: cat.tab === 'all' ? undefined : cat.tab,
            });
            return;
        }
        setActiveCategory(cat.id);
        if (cat.tab) setActive(cat.tab);
        else setActive('all');
        showCatalog();
    };

    const searchCategoryOptions = new Map(
        categories
            .filter((cat) => cat.id !== 'all')
            .map((cat) => [String(cat.id), cat.label]),
    );
    for (const code of [...(props.catalogCategories ?? []), searchCategory]) {
        if (code && code !== 'all' && !searchCategoryOptions.has(code)) {
            searchCategoryOptions.set(code, code.replace(/[_-]/g, ' '));
        }
    }
    const applyPromoCode = () => {
        const val = promoInput.trim().toUpperCase();
        if (val === 'NATURAL10') {
            setPromoInput('NATURAL10');
            setPromoApplied(true);
        }
    };

    const moveHero = (direction: number) =>
        setHeroSlide(
            (current) =>
                (current + direction + heroSlides.length) % heroSlides.length,
        );
    const finishDrag = (x: number) => {
        if (dragStart !== null && Math.abs(x - dragStart) > 45)
            moveHero(x < dragStart ? 1 : -1);
        setDragStart(null);
    };

    const catalogCards = [
        ...liveProducts.map((product) => {
            const sku = product.skus[0];

            return {
                price: sku?.currency === 'UZS' ? Number(sku.base_price) : null,
                card: (
                    <CatalogProductCard
                        key={'catalog-' + product.id}
                        product={product}
                        account={!!user}
                        canBuy={canBuy}
                        canSample={canSample}
                        returning={requestedReview === 'catalog-' + product.id}
                        filters={{
                            ...catalogFilters,
                            page: catalogPage,
                            ...(isSearchPage && { from: 'search' }),
                        }}
                    />
                ),
            };
        }),
        ...visibleOnPage.map((item) => ({
            price: item.price,
            card: (
                <ProductCard
                    key={item.id}
                    item={item}
                    onOpen={() => prepareProduct(item)}
                    onAction={() =>
                        item.kind === 'service' ? setBooking(item) : add(item)
                    }
                />
            ),
        })),
    ];
    if (isSearchPage && searchSort !== 'default') {
        const direction = searchSort === 'price_asc' ? 1 : -1;
        catalogCards.sort((a, b) => {
            if (a.price === null) return b.price === null ? 0 : 1;
            if (b.price === null) return -1;
            return (a.price - b.price) * direction;
        });
    }
    const catalogResults = (
        <>
            {catalog.error && <Feedback error={catalog.error} />}
            {visibleOnPage.length === 0 &&
            liveProducts.length === 0 &&
            !catalog.loading &&
            !catalog.error ? (
                <div className="cart-page-empty">
                    <span>
                        <Icon name="search" size={30} />
                    </span>
                    <h2>Mahsulot topilmadi</h2>
                    <button
                        className="button button--primary"
                        onClick={() =>
                            isSearchPage
                                ? applySearch({ q: '' })
                                : resetHomeCatalog()
                        }
                    >
                        Barcha mahsulotlarni ko‘rish
                    </button>
                </div>
            ) : (
                <div className="market-product-grid">
                    {catalogCards.map(({ card }) => card)}
                </div>
            )}
            {!isSearchPage && catalog.loading && visibleOnPage.length === 0 && (
                <Feedback loading />
            )}
            {catalog.data && (
                <Pagination
                    data={catalog.data}
                    change={(page) =>
                        isSearchPage
                            ? applySearch(catalogFilters, page)
                            : setCatalogPaging({
                                  key: catalogKey,
                                  page,
                              })
                    }
                />
            )}
        </>
    );

    const pageTitle =
        page === 'product'
            ? (currentProduct?.title ??
              (allItems ? 'Mahsulot topilmadi' : 'Mahsulot'))
            : {
                  home: siteProfile.name,
                  cart: 'Savat',
                  checkout: 'Buyurtmani rasmiylashtirish',
                  search: 'Qidiruv natijalari',
              }[page];

    return (
        <div className="storefront min-h-screen">
            <Head title={pageTitle} />
            <header
                className={`storefront-header header${mobileSearchOpen ? ' header--search-open' : ''}`}
            >
                <div className="shell nav">
                    <button
                        className="brand"
                        onClick={() => {
                            setActive('all');
                            setActiveCategory('all');
                            navigate('home');
                        }}
                        aria-label="Bosh sahifa"
                    >
                        <span className="brand-mark">
                            <Icon name="leaf" size={19} />
                        </span>
                        <span className="brand-name" title={siteProfile.name}>
                            {brandName}
                        </span>
                    </button>

                    <form
                        id="storefront-search-form"
                        className="market-search"
                        action="/search"
                        method="get"
                        role="search"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const value = searchInput.current?.value.trim();
                            if (!value) {
                                searchInput.current?.focus();
                                return;
                            }
                            setMobileSearchOpen(false);
                            applySearch({ q: value });
                        }}
                    >
                        <Icon name="search" size={18} />
                        <input
                            key={`${pathname}:${searchQuery}`}
                            ref={searchInput}
                            type="search"
                            name="q"
                            aria-label="Mahsulot, brend yoki xizmat izlang"
                            placeholder="Mahsulot, brend yoki xizmat izlang"
                            defaultValue={searchQuery}
                            maxLength={100}
                            required
                        />
                        <kbd>Ctrl K</kbd>
                        <button type="submit" className="market-search-submit">
                            Qidirish
                        </button>
                    </form>

                    <div className="nav-actions">
                        {accountHref && (
                            <a className="utility-action" href={accountHref}>
                                <Icon name="user" />
                                <span>
                                    <small>Profil</small>
                                    {user ? user.name || 'Kabinet' : 'Kirish'}
                                </span>
                            </a>
                        )}
                        {user && (
                            <Link
                                as="button"
                                type="button"
                                href={logout()}
                                className="storefront-logout"
                                aria-label="Akkauntdan chiqish"
                                onBefore={() => router.flushAll()}
                            >
                                <LogOut size={17} aria-hidden="true" /> Chiqish
                            </Link>
                        )}

                        <button
                            ref={searchToggle}
                            type="button"
                            className="search-trigger"
                            aria-label={
                                mobileSearchOpen
                                    ? 'Qidiruvni yopish'
                                    : 'Qidiruvni ochish'
                            }
                            aria-expanded={mobileSearchOpen}
                            aria-controls="storefront-search-form"
                            onClick={() => setMobileSearchOpen((open) => !open)}
                        >
                            <Icon
                                name={mobileSearchOpen ? 'close' : 'search'}
                            />
                        </button>
                        <button
                            className="icon-button mobile-menu"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Menyu"
                        >
                            <Icon name="menu" />
                        </button>
                        <button
                            className="icon-button cart-button"
                            onClick={() => navigate('cart')}
                            aria-label={`Savat, ${cartCount} mahsulot`}
                        >
                            <Icon name="bag" />
                            {cartCount > 0 && (
                                <span key={cartCount} className="counter">
                                    {cartCount}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                <div className="shell storefront-category-row">
                    <nav className="category-nav" aria-label="Bo‘limlar">
                        {categories.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                aria-pressed={catalogCategory === cat.id}
                                className={cat.isSale ? 'sale-link' : undefined}
                                onClick={() => selectCategory(cat)}
                            >
                                <Icon name={cat.icon} size={16} />
                                {cat.label}
                            </button>
                        ))}
                    </nav>
                    <div
                        className="city-picker-wrap"
                        onBlur={(event) => {
                            if (
                                !event.currentTarget.contains(
                                    event.relatedTarget,
                                )
                            )
                                setCityOpen(false);
                        }}
                    >
                        <button
                            type="button"
                            className="storefront-location-button"
                            onClick={() => setCityOpen((open) => !open)}
                            aria-expanded={cityOpen}
                            aria-controls={
                                cityOpen
                                    ? 'storefront-city-dropdown'
                                    : undefined
                            }
                            aria-label={'Hududni tanlash: ' + regionLabel}
                        >
                            <Icon name="pin" size={16} />
                            <span>{regionLabel}</span>
                            <Icon name="chevronDown" size={13} />
                        </button>
                        {cityOpen && (
                            <div
                                className="dropdown-menu"
                                id="storefront-city-dropdown"
                            >
                                <button
                                    type="button"
                                    className="detect-city-btn"
                                    onClick={() => detectRegion(true)}
                                >
                                    <span>
                                        <Icon name="pin" size={14} />{' '}
                                        {detectingCity
                                            ? regionLabel
                                            : 'Avtomatik aniqlash'}
                                    </span>
                                </button>
                                {cities.map((c) => (
                                    <button
                                        key={c}
                                        type="button"
                                        className={city === c ? 'active' : ''}
                                        onClick={() => {
                                            selectCity(c, true);
                                            setCityOpen(false);
                                        }}
                                    >
                                        {c}{' '}
                                        {city === c && (
                                            <Icon name="check" size={14} />
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {page === 'home' || isSearchPage ? (
                <main>
                    {!isSearchPage && (
                        <section className="market-hero shell">
                            <div
                                className={`banner-carousel ${dragStart !== null ? 'dragging' : ''}`}
                                onPointerDown={(e) => {
                                    if (
                                        (e.target as HTMLElement).closest(
                                            'button',
                                        )
                                    )
                                        return;
                                    setDragStart(e.clientX);
                                }}
                                onPointerUp={(e) => finishDrag(e.clientX)}
                                onPointerLeave={() => setDragStart(null)}
                                onPointerCancel={() => setDragStart(null)}
                            >
                                <div
                                    className="banner-track"
                                    style={{
                                        transform: `translateX(-${heroSlide * 100}%)`,
                                    }}
                                >
                                    {heroSlides.map((slide, index) => (
                                        <article
                                            className={`banner-slide ${slide.theme}`}
                                            key={slide.image}
                                            inert={index !== heroSlide}
                                        >
                                            <div className="banner-copy">
                                                <span>{slide.eyebrow}</span>
                                                <h1>{slide.title}</h1>
                                                <p>{slide.body}</p>
                                                <button
                                                    className="button button--primary"
                                                    onClick={() => {
                                                        setActive(
                                                            slide.targetTab,
                                                        );
                                                        setActiveCategory(
                                                            'all',
                                                        );
                                                        showCatalog();
                                                    }}
                                                >
                                                    {slide.cta}{' '}
                                                    <Icon name="arrow" />
                                                </button>
                                            </div>
                                            <div className="banner-photo">
                                                <img
                                                    src={slide.image}
                                                    alt={slide.alt}
                                                    draggable="false"
                                                />
                                                <div className="banner-badge">
                                                    <Icon
                                                        name="leaf"
                                                        size={17}
                                                    />
                                                    <span>
                                                        <small>
                                                            {siteProfile.name}
                                                        </small>
                                                        <b>Sifat kafolati</b>
                                                    </span>
                                                </div>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    className="banner-arrow banner-arrow--prev"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        moveHero(-1);
                                    }}
                                    aria-label="Oldingi banner"
                                >
                                    <Icon name="chevron" size={19} />
                                </button>
                                <button
                                    type="button"
                                    className="banner-arrow banner-arrow--next"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        moveHero(1);
                                    }}
                                    aria-label="Keyingi banner"
                                >
                                    <Icon name="chevron" size={19} />
                                </button>
                                <div className="banner-dots">
                                    {heroSlides.map((_, index) => (
                                        <button
                                            type="button"
                                            key={index}
                                            className={
                                                heroSlide === index
                                                    ? 'active'
                                                    : ''
                                            }
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setHeroSlide(index);
                                            }}
                                            aria-label={`${index + 1}-banner`}
                                        />
                                    ))}
                                </div>
                            </div>
                        </section>
                    )}

                    {/* <section className="trust-bar" id="values">
            <div className="shell trust-row">
              <span><b>01</b> Mahalliy ishlab chiqaruvchilar</span>
              <span><b>02</b> 100% tabiiy tarkib</span>
              <span><b>03</b> Malakali mutaxassislar</span>
            </div>
          </section> */}

                    <section
                        className={`catalog shell ma-shell ma-pane${isSearchPage ? ' catalog-search-page' : ''}`}
                        id="shop"
                    >
                        {isSearchPage ? (
                            <CatalogSearchResults
                                filters={catalogFilters}
                                filterKey={catalogKey}
                                kinds={tabs.filter((tab) => tab.id !== 'all')}
                                categories={Array.from(
                                    searchCategoryOptions,
                                    ([id, label]) => ({ id, label }),
                                )}
                                apply={applySearch}
                                count={
                                    catalog.error
                                        ? undefined
                                        : visible.length +
                                          (catalog.data?.total ?? 0)
                                }
                                loading={catalog.loading}
                                sort={searchSort}
                                setSort={setSearchSort}
                            >
                                {catalogResults}
                            </CatalogSearchResults>
                        ) : (
                            <>
                                <div className="section-head">
                                    <div>
                                        <span className="kicker">KATALOG</span>
                                        <h2>Saralangan mahsulotlar</h2>
                                    </div>
                                    {(activeCategory !== 'all' ||
                                        searchQuery) && (
                                        <button
                                            className="reset-filter-btn"
                                            onClick={resetHomeCatalog}
                                        >
                                            Filtrlarni tozalash ✕
                                        </button>
                                    )}
                                </div>

                                <div className="tabs" role="tablist">
                                    {tabs.map((tab) => (
                                        <button
                                            key={tab.id}
                                            role="tab"
                                            aria-selected={active === tab.id}
                                            className={
                                                active === tab.id
                                                    ? 'active'
                                                    : ''
                                            }
                                            onClick={() => setActive(tab.id)}
                                        >
                                            <Icon name={tab.icon} size={17} />
                                            <span className="desktop-label">
                                                {tab.label}
                                            </span>
                                            <span className="mobile-label">
                                                {tab.short}
                                            </span>
                                            {active === tab.id && <i />}
                                        </button>
                                    ))}
                                </div>
                                <div className="catalog-toolbar">
                                    <span>
                                        <b>
                                            {visible.length +
                                                liveProducts.length}
                                        </b>{' '}
                                        ta taklif
                                    </span>
                                    <div className="sort-wrap">
                                        <button
                                            type="button"
                                            className={`sort-trigger ${sortOpen ? 'open' : ''}`}
                                            onClick={() =>
                                                setSortOpen((v) => !v)
                                            }
                                        >
                                            <span>Saralash:</span>
                                            <b>
                                                {
                                                    sortOptions.find(
                                                        (s) => s.id === sortBy,
                                                    )?.label
                                                }
                                            </b>
                                            <Icon
                                                name="chevronDown"
                                                size={15}
                                            />
                                        </button>
                                        {sortOpen && (
                                            <div className="dropdown-menu sort-dropdown">
                                                {sortOptions.map((opt) => (
                                                    <button
                                                        key={opt.id}
                                                        className={
                                                            sortBy === opt.id
                                                                ? 'active'
                                                                : ''
                                                        }
                                                        onClick={() => {
                                                            setSortBy(opt.id);
                                                            setSortOpen(false);
                                                        }}
                                                    >
                                                        {opt.label}{' '}
                                                        {sortBy === opt.id && (
                                                            <Icon
                                                                name="check"
                                                                size={14}
                                                            />
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {catalogResults}
                            </>
                        )}
                    </section>
                </main>
            ) : page === 'product' && currentProduct ? (
                <main className="page-main shell">
                    <div className="breadcrumbs">
                        <button onClick={() => navigate('home')}>
                            Bosh sahifa
                        </button>
                        <span>/</span>
                        <button
                            onClick={() => {
                                setActive(currentProduct.kind);
                                navigate('home');
                            }}
                        >
                            {currentProduct.kind === 'physical'
                                ? 'Mahsulotlar'
                                : currentProduct.kind === 'digital'
                                  ? 'Raqamli'
                                  : 'Xizmatlar'}
                        </button>
                        <span>/</span>
                        <b>{currentProduct.title}</b>
                    </div>

                    <div className="product-detail-card">
                        <div className="product-detail-image">
                            <img
                                src={currentProduct.image}
                                alt={currentProduct.title}
                            />
                            <span className="tag">{currentProduct.tag}</span>
                        </div>

                        <div className="product-detail-info">
                            <div className="detail-meta-row">
                                <span className="kicker">
                                    {currentProduct.maker}
                                </span>
                                {currentProduct.kind !== 'service' && (
                                    <span className="rating">
                                        <Icon name="star" size={16} />{' '}
                                        {currentProduct.rating}
                                    </span>
                                )}
                            </div>

                            <h1>{currentProduct.title}</h1>

                            <div className="detail-price-box">
                                <strong>{money(detailUnitPrice)}</strong>
                                {currentProduct.oldPrice && (
                                    <del>{money(currentProduct.oldPrice)}</del>
                                )}
                            </div>

                            {/<[a-z][\s\S]*>/i.test(currentProduct.desc) ? (
                                <div
                                    className="detail-desc detail-rich-desc"
                                    dangerouslySetInnerHTML={{
                                        __html: sanitizeCatalogHtml(
                                            currentProduct.desc,
                                        ),
                                    }}
                                />
                            ) : (
                                <p className="detail-desc">
                                    {currentProduct.desc}
                                </p>
                            )}

                            {currentProduct.optionGroups &&
                                currentProduct.optionGroups.length > 0 && (
                                    <div className="detail-options-stack">
                                        {currentProduct.optionGroups.map(
                                            (group) => (
                                                <div
                                                    className="detail-option-group"
                                                    key={group.name}
                                                >
                                                    <div className="detail-option-head">
                                                        <span>
                                                            {group.name}:
                                                        </span>
                                                        <b>
                                                            {detailOptions[
                                                                group.name
                                                            ] ||
                                                                group.values[0]
                                                                    ?.label}
                                                        </b>
                                                    </div>
                                                    <div className="detail-option-pills">
                                                        {group.values.map(
                                                            (val) => {
                                                                const isSelected =
                                                                    (detailOptions[
                                                                        group
                                                                            .name
                                                                    ] ||
                                                                        group
                                                                            .values[0]
                                                                            ?.label) ===
                                                                    val.label;
                                                                return (
                                                                    <button
                                                                        key={
                                                                            val.label
                                                                        }
                                                                        type="button"
                                                                        className={`detail-option-pill ${isSelected ? 'selected' : ''}`}
                                                                        onClick={() =>
                                                                            setDetailOptions(
                                                                                (
                                                                                    prev,
                                                                                ) => ({
                                                                                    ...prev,
                                                                                    [group.name]:
                                                                                        val.label,
                                                                                }),
                                                                            )
                                                                        }
                                                                    >
                                                                        <span>
                                                                            {
                                                                                val.label
                                                                            }
                                                                        </span>
                                                                        {Boolean(
                                                                            val.priceDelta,
                                                                        ) && (
                                                                            <small>
                                                                                {val.priceDelta! >
                                                                                0
                                                                                    ? `+${money(val.priceDelta!)}`
                                                                                    : money(
                                                                                          val.priceDelta!,
                                                                                      )}
                                                                            </small>
                                                                        )}
                                                                    </button>
                                                                );
                                                            },
                                                        )}
                                                    </div>
                                                </div>
                                            ),
                                        )}
                                    </div>
                                )}

                            {currentProduct.attributes &&
                                currentProduct.attributes.length > 0 && (
                                    <div className="detail-attributes-box">
                                        <h4>
                                            O‘ziga xos sifat va ko‘rsatkichlar
                                        </h4>
                                        <div className="detail-attributes-grid">
                                            {currentProduct.attributes.map(
                                                (attr) => (
                                                    <div
                                                        className="detail-attr-row"
                                                        key={attr.key}
                                                    >
                                                        <span>{attr.key}</span>
                                                        <b>{attr.value}</b>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}

                            <div className="detail-specs-box">
                                <h4>Asosiy afzalliklari</h4>
                                <ul>
                                    {currentProduct.specs.map((s) => (
                                        <li key={s}>
                                            <Icon name="check" size={16} /> {s}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {currentProduct.kind === 'service' && (
                                <div className="detail-booking-box">
                                    <h4>
                                        Qulay sana va vaqtni tanlang (
                                        {months[monthIdx].name})
                                    </h4>
                                    <div className="times">
                                        {[10, 12, 14, 16, 18, 20, 22].map(
                                            (d) => (
                                                <button
                                                    key={d}
                                                    type="button"
                                                    className={
                                                        date === d
                                                            ? 'selected'
                                                            : ''
                                                    }
                                                    onClick={() => setDate(d)}
                                                >
                                                    {d}-
                                                    {
                                                        months[
                                                            monthIdx
                                                        ].name.split(' ')[0]
                                                    }
                                                </button>
                                            ),
                                        )}
                                    </div>
                                    <div
                                        className="times"
                                        style={{ marginTop: '10px' }}
                                    >
                                        {[
                                            '10:00',
                                            '11:30',
                                            '14:00',
                                            '15:30',
                                            '17:00',
                                        ].map((t) => (
                                            <button
                                                key={t}
                                                type="button"
                                                className={
                                                    time === t ? 'selected' : ''
                                                }
                                                onClick={() => setTime(t)}
                                            >
                                                {time === t && (
                                                    <Icon
                                                        name="check"
                                                        size={14}
                                                    />
                                                )}{' '}
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="detail-actions">
                                <div className="qty-control">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setDetailQty((q) =>
                                                Math.max(1, q - 1),
                                            )
                                        }
                                    >
                                        <Icon name="minus" size={15} />
                                    </button>
                                    <span>{detailQty}</span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setDetailQty((q) => q + 1)
                                        }
                                    >
                                        <Icon name="plus" size={15} />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    className="button button--primary"
                                    onClick={() => {
                                        const slot =
                                            currentProduct.kind === 'service'
                                                ? `${date}-${months[monthIdx].name.split(' ')[0]}, ${time}`
                                                : undefined;
                                        add(
                                            currentProduct,
                                            slot,
                                            detailQty,
                                            detailOptions,
                                        );
                                        navigate('cart');
                                    }}
                                >
                                    <Icon name="bag" size={18} /> Savatga
                                    qo‘shish
                                </button>

                                <button
                                    type="button"
                                    className="button button--ghost"
                                    onClick={() => {
                                        const slot =
                                            currentProduct.kind === 'service'
                                                ? `${date}-${months[monthIdx].name.split(' ')[0]}, ${time}`
                                                : undefined;
                                        add(
                                            currentProduct,
                                            slot,
                                            detailQty,
                                            detailOptions,
                                        );
                                        navigate('checkout');
                                    }}
                                >
                                    Hozir xarid qilish{' '}
                                    <Icon name="arrow" size={18} />
                                </button>
                            </div>

                            <div className="detail-perks">
                                <span>
                                    <Icon name="shield" size={16} /> 100% sifat
                                    kafolati
                                </span>
                                <span>
                                    <Icon name="pin" size={16} /> {city} bo‘ylab
                                    yetkazib berish
                                </span>
                            </div>
                        </div>
                    </div>

                    {relatedProducts.length > 0 && (
                        <section className="related-section">
                            <h2>O‘xshash mahsulotlar</h2>
                            <div className="market-product-grid">
                                {relatedProducts.map((item) => (
                                    <ProductCard
                                        key={item.id}
                                        item={item}
                                        onOpen={() => prepareProduct(item)}
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </main>
            ) : page === 'product' ? (
                <main className="page-main shell">
                    {allItems === null ? (
                        <Feedback loading />
                    ) : (
                        <div className="cart-page-empty">
                            <span>
                                <Icon name="search" size={30} />
                            </span>
                            <h2>Mahsulot topilmadi</h2>
                            <Link
                                href="/#shop"
                                className="button button--primary"
                            >
                                Katalogga qaytish
                            </Link>
                        </div>
                    )}
                </main>
            ) : page === 'cart' ? (
                <main className="page-main shell">
                    <div className="breadcrumbs">
                        <button onClick={() => navigate('home')}>
                            Bosh sahifa
                        </button>
                        <span>/</span>
                        <b>Savat</b>
                    </div>
                    <div className="page-title">
                        <div>
                            <span className="kicker">SAVAT</span>
                            <h1>Tanlangan mahsulotlar</h1>
                        </div>
                        {cart.length > 0 && (
                            <button
                                className="clear-cart-btn"
                                onClick={() => setCart([])}
                            >
                                <Icon name="trash" size={15} /> Savatni tozalash
                            </button>
                        )}
                    </div>

                    {cart.length === 0 ? (
                        <div className="cart-page-empty">
                            <span>
                                <Icon name="bag" size={34} />
                            </span>
                            <h2>Savat bo‘sh</h2>
                            <button
                                className="button button--primary"
                                onClick={() => navigate('home')}
                            >
                                Xaridni boshlash <Icon name="arrow" />
                            </button>
                        </div>
                    ) : (
                        <div className="cart-layout">
                            <section className="cart-list">
                                <div className="cart-list-head">
                                    <label>
                                        <input
                                            type="checkbox"
                                            checked={
                                                cart.length > 0 &&
                                                cart.every((e) => e.selected)
                                            }
                                            onChange={(e) =>
                                                toggleSelectAll(
                                                    e.target.checked,
                                                )
                                            }
                                        />
                                        Hammasini tanlash
                                    </label>
                                    <span>{cartCount} ta mahsulot</span>
                                </div>
                                {cart.map((entry) => (
                                    <article
                                        className="cart-page-item"
                                        key={entry.uid}
                                    >
                                        {entry.item.image ? (
                                            <img
                                                src={entry.item.image}
                                                alt={entry.item.title}
                                            />
                                        ) : (
                                            <span className="cart-item-placeholder">
                                                <Icon name="bag" size={25} />
                                            </span>
                                        )}
                                        <div className="cart-page-copy">
                                            <div className="cart-item-top">
                                                <label className="item-check">
                                                    <input
                                                        type="checkbox"
                                                        checked={entry.selected}
                                                        onChange={(ev) =>
                                                            setCart((prev) =>
                                                                prev.map((x) =>
                                                                    x.uid ===
                                                                    entry.uid
                                                                        ? {
                                                                              ...x,
                                                                              selected:
                                                                                  ev
                                                                                      .target
                                                                                      .checked,
                                                                          }
                                                                        : x,
                                                                ),
                                                            )
                                                        }
                                                    />
                                                    <span>
                                                        {entry.item.kind ===
                                                        'physical'
                                                            ? 'Mahsulot'
                                                            : entry.item
                                                                    .kind ===
                                                                'digital'
                                                              ? 'Raqamli'
                                                              : 'Xizmat'}
                                                    </span>
                                                </label>
                                            </div>
                                            <h3>{entry.item.title}</h3>
                                            <p>
                                                {entry.item.maker} ·{' '}
                                                {entry.bookingSlot
                                                    ? `Band qilingan: ${entry.bookingSlot}`
                                                    : entry.item.tag}
                                            </p>
                                            {entry.selectedOptions &&
                                                Object.keys(
                                                    entry.selectedOptions,
                                                ).length > 0 && (
                                                    <div className="cart-option-tags">
                                                        {Object.entries(
                                                            entry.selectedOptions,
                                                        ).map(([k, v]) => (
                                                            <span key={k}>
                                                                <b>{k}:</b> {v}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            <div className="cart-item-controls">
                                                <div className="qty-control">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQty(
                                                                entry.uid,
                                                                -1,
                                                            )
                                                        }
                                                        aria-label="Kamaytirish"
                                                    >
                                                        <Icon
                                                            name="minus"
                                                            size={13}
                                                        />
                                                    </button>
                                                    <span>{entry.qty}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateQty(
                                                                entry.uid,
                                                                1,
                                                            )
                                                        }
                                                        disabled={
                                                            !!entry.sku &&
                                                            entry.qty >=
                                                                entry.sku.stock
                                                        }
                                                        aria-label="Ko‘paytirish"
                                                    >
                                                        <Icon
                                                            name="plus"
                                                            size={13}
                                                        />
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        removeEntry(entry.uid)
                                                    }
                                                >
                                                    <Icon
                                                        name="trash"
                                                        size={15}
                                                    />{' '}
                                                    O‘chirish
                                                </button>
                                            </div>
                                        </div>
                                        <strong>
                                            {entry.sku
                                                ? marketplaceMoney(
                                                      getEntryUnitPrice(entry) *
                                                          entry.qty,
                                                      entry.sku.currency,
                                                  )
                                                : money(
                                                      getEntryUnitPrice(entry) *
                                                          entry.qty,
                                                  )}
                                        </strong>
                                    </article>
                                ))}
                            </section>

                            <aside className="order-card">
                                <h2>Buyurtma</h2>
                                {hasLiveItems ? (
                                    <>
                                        {[...cartAmounts].map(
                                            ([currency, amount]) => (
                                                <div
                                                    className="order-total"
                                                    key={currency}
                                                >
                                                    <span>Jami</span>
                                                    <strong>
                                                        {marketplaceMoney(
                                                            amount,
                                                            currency,
                                                        )}
                                                    </strong>
                                                </div>
                                            ),
                                        )}
                                        <p>
                                            Yakuniy narx rasmiylashtirishda
                                            hisoblanadi.
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <div className="promo-box">
                                            <input
                                                placeholder="Promokod (NATURAL10)"
                                                value={promoInput}
                                                onChange={(e) =>
                                                    setPromoInput(
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            <button
                                                type="button"
                                                onClick={applyPromoCode}
                                            >
                                                Qo‘llash
                                            </button>
                                        </div>
                                        <div>
                                            <span>
                                                Mahsulotlar (
                                                {selectedCart.length})
                                            </span>
                                            <b>{money(subtotal)}</b>
                                        </div>
                                        {discount > 0 && (
                                            <div>
                                                <span>Chegirma (10%)</span>
                                                <b className="free">
                                                    -{money(discount)}
                                                </b>
                                            </div>
                                        )}
                                        <div>
                                            <span>
                                                Yetkazib berish ({city})
                                            </span>
                                            <b
                                                className={
                                                    shipping === 0 ? 'free' : ''
                                                }
                                            >
                                                {shipping === 0
                                                    ? 'Bepul'
                                                    : money(shipping)}
                                            </b>
                                        </div>
                                        <i />
                                        <div className="order-total">
                                            <span>Jami</span>
                                            <strong>{money(total)}</strong>
                                        </div>
                                    </>
                                )}
                                <button
                                    className="button button--primary wide"
                                    disabled={!selectedCart.length}
                                    onClick={() => navigate('checkout')}
                                >
                                    Rasmiylashtirish <Icon name="arrow" />
                                </button>
                            </aside>
                        </div>
                    )}
                </main>
            ) : (
                <CheckoutPage
                    entries={selectedCart}
                    customerName={user?.name}
                    customerEmail={user?.email}
                    canBuy={canBuy}
                    city={city}
                    onPlaced={(uids) =>
                        setCart((prev) =>
                            prev.filter((entry) => !uids.includes(entry.uid)),
                        )
                    }
                    onRemove={removeEntry}
                />
            )}

            <footer className="site-footer">
                <div className="shell">
                    <div className="footer-grid">
                        <div className="footer-col footer-about">
                            <button
                                className="brand footer-brand"
                                onClick={() => navigate('home')}
                            >
                                <span className="brand-mark">
                                    <Icon name="leaf" size={19} />
                                </span>
                                <span
                                    className="brand-name"
                                    title={siteProfile.name}
                                >
                                    {brandName}
                                </span>
                            </button>
                            {siteProfile.description && (
                                <p>{siteProfile.description}</p>
                            )}
                            <div className="footer-contacts">
                                {siteProfile.contact_phone && (
                                    <a
                                        href={`tel:${siteProfile.contact_phone.replace(/[^+0-9]/g, '')}`}
                                    >
                                        <Icon name="phone" size={18} />{' '}
                                        {siteProfile.contact_phone}
                                    </a>
                                )}
                                {siteProfile.contact_email && (
                                    <a
                                        href={`mailto:${encodeURIComponent(siteProfile.contact_email).replace('%40', '@')}`}
                                    >
                                        <Mail size={16} aria-hidden="true" />{' '}
                                        {siteProfile.contact_email}
                                    </a>
                                )}
                                {siteProfile.support_hours && (
                                    <span>
                                        <Icon name="clock" size={16} />{' '}
                                        {siteProfile.support_hours}
                                    </span>
                                )}
                                <span>
                                    <Icon name="pin" size={16} /> {city}
                                </span>
                            </div>
                        </div>

                        <div className="footer-col">
                            <h4>Katalog</h4>
                            <ul>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            selectCategory(categories[0])
                                        }
                                    >
                                        <Icon name="grid" size={16} /> Barcha
                                        mahsulotlar
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            selectCategory(categories[1])
                                        }
                                    >
                                        <Icon name="sparkle" size={16} />{' '}
                                        Parvarish vositalari
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            selectCategory(categories[2])
                                        }
                                    >
                                        <Icon name="heart" size={16} />{' '}
                                        Salomatlik va moylar
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            selectCategory(categories[4])
                                        }
                                    >
                                        <Icon name="play" size={16} /> Raqamli
                                        kurslar
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            selectCategory(categories[5])
                                        }
                                    >
                                        <Icon name="users" size={16} />{' '}
                                        Mutaxassis xizmatlari
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            selectCategory(categories[6])
                                        }
                                    >
                                        <Icon name="tag" size={16} /> Aksiya va
                                        chegirmalar
                                    </button>
                                </li>
                            </ul>
                        </div>

                        <div className="footer-col">
                            <h4>Xaridorlarga</h4>
                            <ul>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => navigate('cart')}
                                    >
                                        <Icon name="bag" size={16} /> Savatcha (
                                        {cartCount})
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => navigate('checkout')}
                                    >
                                        <Icon name="card" size={16} />{' '}
                                        Buyurtmani rasmiylashtirish
                                    </button>
                                </li>
                                {accountHref && (
                                    <li>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                location.href = accountHref;
                                            }}
                                        >
                                            <Icon name="user" size={16} />{' '}
                                            {user
                                                ? 'Shaxsiy kabinet'
                                                : 'Tizimga kirish'}
                                        </button>
                                    </li>
                                )}
                                <li>
                                    <a href="#values">
                                        <Icon name="shield" size={16} /> Sifat
                                        kafolati
                                    </a>
                                </li>
                            </ul>
                        </div>

                        <div className="footer-col">
                            <h4>To‘lov tizimlari</h4>
                            <div className="footer-payments">
                                <span>
                                    <BrandLogo name="Payme" /> Payme
                                </span>
                                <span>
                                    <BrandLogo name="Click" /> Click
                                </span>
                                <span>
                                    <BrandLogo name="Uzum" /> Uzum
                                </span>
                                <span>
                                    <BrandLogo name="Uzcard" /> Uzcard
                                </span>
                                <span>
                                    <BrandLogo name="Humo" /> Humo
                                </span>
                            </div>
                            {socialLinks.some(([, href]) => href) && (
                                <>
                                    <h4 className="footer-subhead">
                                        Biz ijtimoiy tarmoqlarda
                                    </h4>
                                    <div className="footer-socials">
                                        {socialLinks.map(
                                            ([platform, href]) =>
                                                href && (
                                                    <a
                                                        key={platform}
                                                        href={href}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <BrandLogo
                                                            name={platform}
                                                        />{' '}
                                                        {platform}
                                                    </a>
                                                ),
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="footer-bottom">
                        <span>
                            © 2026 «222NATURALS MARKETPLACE» MChJ. Barcha
                            huquqlar himoyalangan.
                        </span>
                        <div className="footer-legal"></div>
                    </div>
                </div>
            </footer>

            {mobileMenuOpen && (
                <div
                    className="overlay drawer-overlay"
                    onMouseDown={() => setMobileMenuOpen(false)}
                >
                    <aside
                        className="drawer mobile-drawer"
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        <div className="drawer-head">
                            <h2>Menyu</h2>
                            <button
                                className="icon-button"
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                <Icon name="close" />
                            </button>
                        </div>
                        <div className="drawer-content mobile-nav-list">
                            {categories.map((cat) => (
                                <button
                                    key={cat.id}
                                    className={
                                        catalogCategory === cat.id
                                            ? 'active'
                                            : ''
                                    }
                                    onClick={() => selectCategory(cat)}
                                >
                                    <span className="nav-item-label">
                                        <Icon name={cat.icon} size={17} />{' '}
                                        {cat.label}
                                    </span>
                                    <Icon name="chevron" size={16} />
                                </button>
                            ))}
                            <button
                                onClick={() => {
                                    setMobileMenuOpen(false);
                                    navigate('cart');
                                }}
                            >
                                Savat ({cartCount}){' '}
                                <Icon name="bag" size={16} />
                            </button>
                            {accountHref && (
                                <button
                                    onClick={() => {
                                        location.href = accountHref;
                                    }}
                                >
                                    {user
                                        ? user.name || 'Kabinet'
                                        : 'Kirish / Ro‘yxatdan o‘tish'}{' '}
                                    <Icon name="user" size={16} />
                                </button>
                            )}
                        </div>
                        {user && (
                            <div className="drawer-footer">
                                <Link
                                    as="button"
                                    type="button"
                                    href={logout()}
                                    className="button button--ghost wide"
                                    onBefore={() => router.flushAll()}
                                    onSuccess={() => setMobileMenuOpen(false)}
                                >
                                    <LogOut size={18} aria-hidden="true" />{' '}
                                    Akkauntdan chiqish
                                </Link>
                            </div>
                        )}
                    </aside>
                </div>
            )}

            {quick && (
                <div className="overlay" onMouseDown={() => setQuick(null)}>
                    <div
                        className="modal quick-modal"
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        <button
                            className="modal-close"
                            onClick={() => setQuick(null)}
                        >
                            <Icon name="close" />
                        </button>
                        <div className="quick-image">
                            <img src={quick.image} alt={quick.title} />
                            <span className="tag">{quick.tag}</span>
                        </div>
                        <div className="quick-copy">
                            <span className="kicker">{quick.maker}</span>
                            <h2>{quick.title}</h2>
                            <div className="rating">
                                <Icon name="star" size={15} /> {quick.rating}
                            </div>
                            <p>{quick.desc}</p>
                            <ul>
                                {quick.specs.map((s) => (
                                    <li key={s}>
                                        <Icon name="check" size={16} /> {s}
                                    </li>
                                ))}
                            </ul>
                            <div className="quick-bottom">
                                <div className="price-stack">
                                    <strong>{money(quick.price)}</strong>
                                    {quick.oldPrice && (
                                        <del>{money(quick.oldPrice)}</del>
                                    )}
                                </div>
                                <button
                                    className="button button--primary"
                                    onClick={() => {
                                        add(quick);
                                        setQuick(null);
                                    }}
                                >
                                    Savatga qo‘shish{' '}
                                    <Icon name="bag" size={18} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {booking && (
                <div className="overlay" onMouseDown={() => setBooking(null)}>
                    <div
                        className="modal booking-modal"
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        <div className="modal-top">
                            <div>
                                <span className="kicker">VAQTNI TANLASH</span>
                                <h2>{booking.title}</h2>
                                <p>
                                    {booking.maker} · {booking.tag}
                                </p>
                            </div>
                            <button
                                className="icon-button"
                                onClick={() => setBooking(null)}
                            >
                                <Icon name="close" />
                            </button>
                        </div>
                        <div className="calendar-head">
                            <button
                                type="button"
                                aria-label="Oldingi oy"
                                onClick={() =>
                                    setMonthIdx(
                                        (i) =>
                                            (i - 1 + months.length) %
                                            months.length,
                                    )
                                }
                            >
                                <Icon name="chevron" />
                            </button>
                            <b>{months[monthIdx].name}</b>
                            <button
                                type="button"
                                aria-label="Keyingi oy"
                                onClick={() =>
                                    setMonthIdx((i) => (i + 1) % months.length)
                                }
                            >
                                <Icon name="chevron" />
                            </button>
                        </div>
                        <div className="week">
                            <span>Du</span>
                            <span>Se</span>
                            <span>Ch</span>
                            <span>Pa</span>
                            <span>Ju</span>
                            <span>Sh</span>
                            <span>Ya</span>
                        </div>
                        <div className="dates">
                            {[...Array(months[monthIdx].days)].map((_, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    className={date === i + 1 ? 'selected' : ''}
                                    onClick={() => setDate(i + 1)}
                                    disabled={monthIdx === 0 && i + 1 < 5}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>
                        <h4>Soatni tanlang</h4>
                        <div className="times">
                            {['10:00', '11:30', '14:00', '15:30', '17:00'].map(
                                (t) => (
                                    <button
                                        type="button"
                                        className={time === t ? 'selected' : ''}
                                        onClick={() => setTime(t)}
                                        key={t}
                                    >
                                        {time === t && (
                                            <Icon name="check" size={14} />
                                        )}{' '}
                                        {t}
                                    </button>
                                ),
                            )}
                        </div>
                        <div className="booking-footer">
                            <div>
                                <small>
                                    {date}-{months[monthIdx].name.split(' ')[0]}
                                    , {time}
                                </small>
                                <strong>{money(booking.price)}</strong>
                            </div>
                            <button
                                className="button button--primary"
                                onClick={() => {
                                    add(
                                        booking,
                                        `${date}-${months[monthIdx].name.split(' ')[0]}, ${time}`,
                                    );
                                    setBooking(null);
                                }}
                            >
                                Band qilish <Icon name="arrow" />
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
