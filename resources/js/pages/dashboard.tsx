import { Head, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import CatalogDescriptionField from '@/components/CatalogDescriptionField';
import { sanitizeCatalogHtml } from '@/lib/catalog-html';
import { useLocationPackage } from '@/lib/location-package';

type Pillar = 'physical' | 'digital' | 'service';
type NavSection = 'overview' | 'catalog' | 'orders' | 'schedule' | 'finance';
type DateRange = 'today' | '7d' | '30d' | '1y';
type ChartFilter = 'all' | Pillar;

interface ProductOptionValue {
    label: string;
    priceDelta?: number;
}

interface ProductOptionGroup {
    name: string;
    values: ProductOptionValue[];
}

interface ProductAttribute {
    key: string;
    value: string;
}

interface PhysicalItem {
    id: number;
    kind: 'physical';
    title: string;
    vendor: string;
    sku: string;
    stock: number;
    maxStock: number;
    courierStatus: 'Omborxonada' | 'Qadoqlanmoqda' | 'Kuryerda' | 'Kam qoldi';
    warehouse: string;
    price: number;
    sales: number;
    status: 'Faol' | 'Tugagan';
    image: string;
    createdAt: string;
    description?: string;
    optionGroups?: ProductOptionGroup[];
    attributes?: ProductAttribute[];
}

interface DigitalItem {
    id: number;
    kind: 'digital';
    title: string;
    vendor: string;
    sku: string;
    format: 'MP3 Audio' | 'PDF Kitob' | 'Full HD Kurs';
    fileSize: string;
    cloudBucket: string;
    apiKey: string;
    licenseType: 'Shaxsiy litsenziya' | 'Korporativ API';
    downloads: number;
    price: number;
    status: 'Faol' | 'Arxiv';
    image: string;
    createdAt: string;
    description?: string;
    optionGroups?: ProductOptionGroup[];
    attributes?: ProductAttribute[];
}

interface ServiceItem {
    id: number;
    kind: 'service';
    title: string;
    specialist: string;
    sku: string;
    duration: string;
    mode: 'Offline · Wellness Markaz' | 'Onlayn · Zoom HD';
    bookedSlots: number;
    totalSlots: number;
    commissionRate: number;
    sessionLink: string;
    nextSlot: string;
    price: number;
    status: 'Qabul ochiq' | 'Band';
    image: string;
    createdAt: string;
    description?: string;
    optionGroups?: ProductOptionGroup[];
    attributes?: ProductAttribute[];
}

type AnyCatalogItem = PhysicalItem | DigitalItem | ServiceItem;

interface OrderRow {
    id: string;
    customer: string;
    phone: string;
    itemTitle: string;
    pillar: Pillar;
    amount: number;
    margin: number;
    fulfillment: string;
    payment: 'Payme' | 'Click' | 'Uzum';
    createdAt?: string;
    time?: string;
    status: 'Yakunlandi' | 'Jarayonda' | 'Yetkazilmoqda';
}

const STORAGE_KEYS = {
    physical: '222naturals_catalog_physical',
    digital: '222naturals_catalog_digital',
    service: '222naturals_catalog_service',
    orders: '222naturals_orders',
};

function loadStored<T>(key: string): T[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

const formatUzs = (n: number) =>
    `${new Intl.NumberFormat('uz-UZ').format(Math.round(n))} so‘m`;

function formatOrderTime(createdAt?: string, fallback?: string): string {
    if (!createdAt) return fallback || '—';
    const d = new Date(createdAt);
    if (Number.isNaN(d.getTime())) return fallback || '—';
    return d.toLocaleString('uz-UZ', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function isWithinRange(isoDate: string | undefined, range: DateRange): boolean {
    if (!isoDate) return true;
    const ts = new Date(isoDate).getTime();
    if (Number.isNaN(ts)) return true;
    const now = Date.now();
    const diffDays = (now - ts) / (1000 * 60 * 60 * 24);
    if (range === 'today') return diffDays <= 1;
    if (range === '7d') return diffDays <= 7;
    if (range === '30d') return diffDays <= 30;
    return diffDays <= 365;
}

function DashIcon({ name, size = 17 }: { name: string; size?: number }) {
    const paths: Record<string, React.ReactNode> = {
        leaf: (
            <path d="M20 4C11 4 5 8 5 15c0 3 2 5 5 5 7 0 10-8 10-16ZM4 21c2-5 6-8 11-11" />
        ),
        grid: (
            <>
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </>
        ),
        box: (
            <>
                <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                <path d="m12 12 8-4.5M12 12v9M12 12 4 7.5" />
            </>
        ),
        cloud: (
            <>
                <path d="M17.5 19H7a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17.3 9.5a4.5 4.5 0 0 1 .2 9.5Z" />
                <path d="m12 11v6m-2.5-2.5L12 17l2.5-2.5" />
            </>
        ),
        calendar: (
            <>
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M8 3v4m8-4v4M3 10h18" />
            </>
        ),
        orders: (
            <>
                <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <path d="M9 12h6M9 16h4" />
            </>
        ),
        wallet: (
            <>
                <rect x="3" y="6" width="18" height="13" rx="2" />
                <path d="M3 10h18M16 14h2" />
            </>
        ),
        search: (
            <>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
            </>
        ),
        plus: <path d="M12 5v14M5 12h14" />,
        check: <path d="m5 12 4 4L19 6" />,
        alert: (
            <>
                <path d="m12 3 9.5 16.5H2.5L12 3Z" />
                <path d="M12 10v4m0 3h.01" />
            </>
        ),
        close: <path d="m6 6 12 12M18 6 6 18" />,
        arrowUp: <path d="M7 17 17 7M9 7h8v8" />,
        key: (
            <>
                <circle cx="7.5" cy="15.5" r="4.5" />
                <path d="m10.7 12.3 9.3-9.3m-3 3 3 3m-5.5-.5 2.5 2.5" />
            </>
        ),
        link: (
            <>
                <path d="M10 13a5 5 0 0 0 7.5.5l2.5-2.5a5 5 0 0 0-7-7l-1.5 1.5" />
                <path d="M14 11a5 5 0 0 0-7.5-.5L4 13a5 5 0 0 0 7 7l1.5-1.5" />
            </>
        ),
        truck: (
            <>
                <rect x="2" y="6" width="13" height="10" rx="1" />
                <path d="M15 9h4l3 3v4h-7V9Z" />
                <circle cx="7" cy="18" r="2" />
                <circle cx="18" cy="18" r="2" />
            </>
        ),
        refresh: (
            <>
                <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" />
                <path d="M21 3v5h-5" />
            </>
        ),
        store: (
            <>
                <path d="M3 9.5 5 4h14l2 5.5a3.5 3.5 0 0 1-7 0 3.5 3.5 0 0 1-7 0 3.5 3.5 0 0 1-4 0Z" />
                <path d="M5 13v7h14v-7" />
            </>
        ),
        trash: (
            <>
                <path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14" />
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
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {paths[name]}
        </svg>
    );
}

export default function Dashboard() {
    const { auth } = usePage<{
        auth?: { user?: { name?: string; email?: string } };
    }>().props;
    const [activeSection, setActiveSection] = useState<NavSection>('overview');
    const [activePillar, setActivePillar] = useState<Pillar>('physical');
    const [dateRange, setDateRange] = useState<DateRange>('30d');
    const [chartFilter, setChartFilter] = useState<ChartFilter>('all');
    const [globalSearch, setGlobalSearch] = useState('');
    const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);

    // Individual Table Search & Filter States
    const [physicalSearch, setPhysicalSearch] = useState('');
    const [physicalFilter, setPhysicalFilter] = useState<
        'all' | 'Omborxonada' | 'Kam qoldi' | 'Kuryerda'
    >('all');

    const [digitalSearch, setDigitalSearch] = useState('');
    const [digitalFilter, setDigitalFilter] = useState<
        'all' | 'MP3 Audio' | 'PDF Kitob' | 'Full HD Kurs'
    >('all');

    const [serviceSearch, setServiceSearch] = useState('');
    const [serviceFilter, setServiceFilter] = useState<
        'all' | 'Offline' | 'Onlayn'
    >('all');

    const [orderSearch, setOrderSearch] = useState('');
    const [orderFilter, setOrderFilter] = useState<
        'all' | 'Yakunlandi' | 'Yetkazilmoqda' | 'Jarayonda'
    >('all');

    // Clean persistent states (no fake initial data)
    const [physicalList, setPhysicalList] = useState<PhysicalItem[]>(() =>
        loadStored<PhysicalItem>(STORAGE_KEYS.physical),
    );
    const [digitalList, setDigitalList] = useState<DigitalItem[]>(() =>
        loadStored<DigitalItem>(STORAGE_KEYS.digital),
    );
    const [serviceList, setServiceList] = useState<ServiceItem[]>(() =>
        loadStored<ServiceItem>(STORAGE_KEYS.service),
    );
    const [orders, setOrders] = useState<OrderRow[]>(() =>
        loadStored<OrderRow>(STORAGE_KEYS.orders),
    );

    useEffect(() => {
        try {
            localStorage.setItem(
                STORAGE_KEYS.physical,
                JSON.stringify(physicalList),
            );
        } catch {}
    }, [physicalList]);

    useEffect(() => {
        try {
            localStorage.setItem(
                STORAGE_KEYS.digital,
                JSON.stringify(digitalList),
            );
        } catch {}
    }, [digitalList]);

    useEffect(() => {
        try {
            localStorage.setItem(
                STORAGE_KEYS.service,
                JSON.stringify(serviceList),
            );
        } catch {}
    }, [serviceList]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
        } catch {}
    }, [orders]);

    // Slide-over Inspect Drawer & Add Modal
    const { locationNames: packageLocations, city: detectedLocation } =
        useLocationPackage();
    const [inspectItem, setInspectItem] = useState<AnyCatalogItem | null>(null);
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [newKind, setNewKind] = useState<Pillar>('physical');
    const [newTitle, setNewTitle] = useState('');
    const [newVendor, setNewVendor] = useState('');
    const [newPrice, setNewPrice] = useState('');
    const [newSku, setNewSku] = useState('');
    const [newImage, setNewImage] = useState('');
    // Pillar-specific fields
    const [newStock, setNewStock] = useState('');
    const [newMaxStock, setNewMaxStock] = useState('');
    const [newWarehouse, setNewWarehouse] = useState('');
    const [newFileSize, setNewFileSize] = useState('');
    const [newCloudBucket, setNewCloudBucket] = useState('');
    const [newDuration, setNewDuration] = useState('');
    const [newTotalSlots, setNewTotalSlots] = useState('');
    const [newNextSlot, setNewNextSlot] = useState('');
    const [newSessionLink, setNewSessionLink] = useState('');
    // Extensible product options (size, volume, variant) & custom qualities (attributes)
    const [newDescription, setNewDescription] = useState('');
    const [newOptionName, setNewOptionName] = useState('O‘lchami');
    const [newOptionValuesRaw, setNewOptionValuesRaw] = useState('');
    const [newAttributes, setNewAttributes] = useState<ProductAttribute[]>([
        { key: '', value: '' },
    ]);

    const [toastMsg, setToastMsg] = useState<string | null>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setInspectItem(null);
                setAddModalOpen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const notify = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(null), 3000);
    };

    const copySessionLink = async (link: string) => {
        try {
            await navigator.clipboard.writeText(link);
            notify('Havola nusxalandi');
        } catch {
            notify('Havolani nusxalab bo‘lmadi');
        }
    };

    const rangedOrders = useMemo(() => {
        return orders.filter((o) => isWithinRange(o.createdAt, dateRange));
    }, [orders, dateRange]);

    const metrics = useMemo(() => {
        const physOrders = rangedOrders.filter((o) => o.pillar === 'physical');
        const digOrders = rangedOrders.filter((o) => o.pillar === 'digital');
        const srvOrders = rangedOrders.filter((o) => o.pillar === 'service');

        const physCatalogRev = physicalList.reduce(
            (s, i) => s + i.price * i.sales,
            0,
        );
        const digCatalogRev = digitalList.reduce(
            (s, i) => s + i.price * i.downloads,
            0,
        );
        const srvCatalogGross = serviceList.reduce(
            (s, i) => s + i.price * i.bookedSlots,
            0,
        );

        const physOrderRev = physOrders.reduce((s, o) => s + o.amount, 0);
        const digOrderRev = digOrders.reduce((s, o) => s + o.amount, 0);
        const srvOrderGross = srvOrders.reduce((s, o) => s + o.amount, 0);

        const physRev = physCatalogRev + physOrderRev;
        const digRev = digCatalogRev + digOrderRev;
        const srvGross = srvCatalogGross + srvOrderGross;
        const srvComm =
            serviceList.reduce(
                (s, i) =>
                    s + i.price * i.bookedSlots * (i.commissionRate / 100),
                0,
            ) + srvOrders.reduce((s, o) => s + o.margin, 0);

        const gmv = physRev + digRev + srvGross;
        const orderMargin = rangedOrders.reduce((s, o) => s + o.margin, 0);
        const catalogMargin =
            physCatalogRev * 0.14 +
            digCatalogRev * 0.22 +
            serviceList.reduce(
                (s, i) =>
                    s + i.price * i.bookedSlots * (i.commissionRate / 100),
                0,
            );
        const netMargin = orderMargin + catalogMargin;

        const totalBooked = serviceList.reduce((s, i) => s + i.bookedSlots, 0);
        const totalCap = serviceList.reduce((s, i) => s + i.totalSlots, 0);
        const occupancy =
            totalCap > 0 ? Math.round((totalBooked / totalCap) * 100) : 0;

        const totalStock = physicalList.reduce((s, i) => s + i.stock, 0);
        const deliveredCount =
            physOrders.length + physicalList.reduce((s, i) => s + i.sales, 0);
        const downloadedCount =
            digOrders.length + digitalList.reduce((s, i) => s + i.downloads, 0);
        const completedSessions = srvOrders.length + totalBooked;

        return {
            physRev,
            digRev,
            srvGross,
            srvComm,
            gmv,
            netMargin,
            occupancy,
            totalBooked,
            totalCap,
            totalStock,
            deliveredCount,
            downloadedCount,
            completedSessions,
            totalOrders: rangedOrders.length,
            lowStockCount: physicalList.filter((p) => p.stock <= 10).length,
        };
    }, [physicalList, digitalList, serviceList, rangedOrders]);

    // Real 7-day timeline computed from actual orders
    const timelineSeries = useMemo(() => {
        const dayNames = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
        const days: {
            dateKey: string;
            label: string;
            physical: number;
            digital: number;
            service: number;
        }[] = [];
        const now = new Date();
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(now.getDate() - i);
            const dateKey = d.toISOString().slice(0, 10);
            days.push({
                dateKey,
                label: dayNames[d.getDay()],
                physical: 0,
                digital: 0,
                service: 0,
            });
        }
        orders.forEach((o) => {
            if (!o.createdAt) return;
            const key = o.createdAt.slice(0, 10);
            const bucket = days.find((d) => d.dateKey === key);
            if (bucket) {
                bucket[o.pillar] += o.amount;
            }
        });
        return days;
    }, [orders]);

    const filteredPhysical = useMemo(() => {
        const q = (physicalSearch || globalSearch).trim().toLowerCase();
        return physicalList.filter((i) => {
            const matchQ =
                !q ||
                i.title.toLowerCase().includes(q) ||
                i.sku.toLowerCase().includes(q) ||
                i.vendor.toLowerCase().includes(q) ||
                i.warehouse.toLowerCase().includes(q);
            const matchF =
                physicalFilter === 'all' || i.courierStatus === physicalFilter;
            return matchQ && matchF;
        });
    }, [physicalList, physicalSearch, globalSearch, physicalFilter]);

    const filteredDigital = useMemo(() => {
        const q = (digitalSearch || globalSearch).trim().toLowerCase();
        return digitalList.filter((i) => {
            const matchQ =
                !q ||
                i.title.toLowerCase().includes(q) ||
                i.sku.toLowerCase().includes(q) ||
                i.vendor.toLowerCase().includes(q) ||
                i.apiKey.toLowerCase().includes(q);
            const matchF =
                digitalFilter === 'all' || i.format === digitalFilter;
            return matchQ && matchF;
        });
    }, [digitalList, digitalSearch, globalSearch, digitalFilter]);

    const filteredService = useMemo(() => {
        const q = (serviceSearch || globalSearch).trim().toLowerCase();
        return serviceList.filter((i) => {
            const matchQ =
                !q ||
                i.title.toLowerCase().includes(q) ||
                i.sku.toLowerCase().includes(q) ||
                i.specialist.toLowerCase().includes(q) ||
                i.nextSlot.toLowerCase().includes(q);
            const matchF =
                serviceFilter === 'all' ||
                i.mode.toLowerCase().includes(serviceFilter.toLowerCase());
            return matchQ && matchF;
        });
    }, [serviceList, serviceSearch, globalSearch, serviceFilter]);

    const filteredOrders = useMemo(() => {
        const q = (orderSearch || globalSearch).trim().toLowerCase();
        return orders.filter((o) => {
            const matchQ =
                !q ||
                o.id.toLowerCase().includes(q) ||
                o.customer.toLowerCase().includes(q) ||
                o.phone.toLowerCase().includes(q) ||
                o.itemTitle.toLowerCase().includes(q) ||
                o.fulfillment.toLowerCase().includes(q) ||
                o.payment.toLowerCase().includes(q);
            const matchF = orderFilter === 'all' || o.status === orderFilter;
            return matchQ && matchF;
        });
    }, [orders, orderSearch, globalSearch, orderFilter]);

    const adjustPhysicalStock = (id: number, delta: number) => {
        setPhysicalList((prev) =>
            prev.map((item) => {
                if (item.id !== id) return item;
                const nextStock = Math.max(0, item.stock + delta);
                const nextMax = Math.max(item.maxStock, nextStock);
                const courierStatus =
                    nextStock <= 10
                        ? 'Kam qoldi'
                        : item.courierStatus === 'Kam qoldi'
                          ? 'Omborxonada'
                          : item.courierStatus;
                const updated: PhysicalItem = {
                    ...item,
                    stock: nextStock,
                    maxStock: nextMax,
                    courierStatus,
                    status: nextStock === 0 ? 'Tugagan' : 'Faol',
                };
                if (inspectItem?.id === id) setInspectItem(updated);
                return updated;
            }),
        );
        notify('Ombor qoldig‘i yangilandi');
    };

    const regenerateApiKey = (id: number) => {
        const rand = Math.random().toString(16).substring(2, 14);
        const newKey = `nk_live_${rand}`;
        setDigitalList((prev) =>
            prev.map((item) => {
                if (item.id !== id) return item;
                const updated = { ...item, apiKey: newKey };
                if (inspectItem?.id === id) setInspectItem(updated);
                return updated;
            }),
        );
        notify('Yangi API litsenziya kaliti yaratildi');
    };

    const deleteCatalogItem = (item: AnyCatalogItem) => {
        if (item.kind === 'physical') {
            setPhysicalList((prev) => prev.filter((x) => x.id !== item.id));
        } else if (item.kind === 'digital') {
            setDigitalList((prev) => prev.filter((x) => x.id !== item.id));
        } else {
            setServiceList((prev) => prev.filter((x) => x.id !== item.id));
        }
        if (inspectItem?.id === item.id) setInspectItem(null);
        notify('Pozitsiya o‘chirildi');
    };

    const deleteOrder = (id: string) => {
        setOrders((prev) => prev.filter((o) => o.id !== id));
        notify('Buyurtma o‘chirildi');
    };

    const handleCreateItem = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim() || !newVendor.trim()) return;
        const priceNum = Math.max(0, Number(newPrice) || 0);
        const nowIso = new Date().toISOString();

        // Parse extensible option group (e.g. "S:0, M:25000, L:50000" or "30 ml, 50 ml, 100 ml")
        const parsedOptionGroups: ProductOptionGroup[] = [];
        if (newOptionName.trim() && newOptionValuesRaw.trim()) {
            const values: ProductOptionValue[] = newOptionValuesRaw
                .split(',')
                .map((chunk) => chunk.trim())
                .filter(Boolean)
                .map((chunk) => {
                    const [lbl, deltaStr] = chunk
                        .split(':')
                        .map((s) => s.trim());
                    const delta = deltaStr ? Number(deltaStr) : 0;
                    return {
                        label: lbl,
                        priceDelta: Number.isNaN(delta) ? 0 : delta,
                    };
                });
            if (values.length > 0) {
                parsedOptionGroups.push({
                    name: newOptionName.trim(),
                    values,
                });
            }
        }

        // Parse custom product attributes/qualities
        const parsedAttributes: ProductAttribute[] = newAttributes
            .map((a) => ({ key: a.key.trim(), value: a.value.trim() }))
            .filter((a) => a.key && a.value);

        if (newKind === 'physical') {
            const stockNum = Math.max(0, Number(newStock) || 0);
            const maxStockNum = Math.max(
                stockNum,
                Number(newMaxStock) || stockNum || 1,
            );
            const created: PhysicalItem = {
                id: Date.now(),
                kind: 'physical',
                title: newTitle.trim(),
                vendor: newVendor.trim(),
                sku: newSku.trim() || `PHY-${Date.now().toString().slice(-5)}`,
                stock: stockNum,
                maxStock: maxStockNum,
                courierStatus: stockNum <= 10 ? 'Kam qoldi' : 'Omborxonada',
                warehouse:
                    newWarehouse.trim() ||
                    detectedLocation ||
                    packageLocations[0] ||
                    'Asosiy ombor',
                price: priceNum,
                sales: 0,
                status: stockNum > 0 ? 'Faol' : 'Tugagan',
                image: newImage.trim(),
                createdAt: nowIso,
                description: newDescription.trim(),
                optionGroups: parsedOptionGroups,
                attributes: parsedAttributes,
            };
            setPhysicalList((prev) => [created, ...prev]);
            setActivePillar('physical');
        } else if (newKind === 'digital') {
            const created: DigitalItem = {
                id: Date.now(),
                kind: 'digital',
                title: newTitle.trim(),
                vendor: newVendor.trim(),
                sku: newSku.trim() || `DIG-${Date.now().toString().slice(-5)}`,
                format: 'PDF Kitob',
                fileSize: newFileSize.trim() || '—',
                cloudBucket: newCloudBucket.trim() || '—',
                apiKey: `nk_live_${Math.random().toString(16).substring(2, 12)}`,
                licenseType: 'Shaxsiy litsenziya',
                downloads: 0,
                price: priceNum,
                status: 'Faol',
                image: newImage.trim(),
                createdAt: nowIso,
                description: newDescription.trim(),
                optionGroups: parsedOptionGroups,
                attributes: parsedAttributes,
            };
            setDigitalList((prev) => [created, ...prev]);
            setActivePillar('digital');
        } else {
            const slotsNum = Math.max(1, Number(newTotalSlots) || 1);
            const commNum = 15;
            const created: ServiceItem = {
                id: Date.now(),
                kind: 'service',
                title: newTitle.trim(),
                specialist: newVendor.trim(),
                sku: newSku.trim() || `SRV-${Date.now().toString().slice(-5)}`,
                duration: newDuration.trim() || '60 daqiqa',
                mode: 'Offline · Wellness Markaz',
                bookedSlots: 0,
                totalSlots: slotsNum,
                commissionRate: commNum,
                sessionLink: newSessionLink.trim() || '—',
                nextSlot: newNextSlot.trim() || 'Belgilanmagan',
                price: priceNum,
                status: 'Qabul ochiq',
                image: newImage.trim(),
                createdAt: nowIso,
                description: newDescription.trim(),
                optionGroups: parsedOptionGroups,
                attributes: parsedAttributes,
            };
            setServiceList((prev) => [created, ...prev]);
            setActivePillar('service');
        }

        setNewTitle('');
        setNewVendor('');
        setNewPrice('');
        setNewSku('');
        setNewImage('');
        setNewStock('');
        setNewMaxStock('');
        setNewWarehouse('');
        setNewFileSize('');
        setNewCloudBucket('');
        setNewDuration('');
        setNewTotalSlots('');
        setNewNextSlot('');
        setNewSessionLink('');
        setNewOptionValuesRaw('');
        setNewDescription('');
        setNewAttributes([{ key: '', value: '' }]);
        setAddModalOpen(false);
        notify('Yangi pozitsiya katalogga qo‘shildi');
    };

    // Smooth SVG Cubic Bezier Chart Coordinates
    const chartWidth = 780;
    const chartHeight = 232;
    const maxVal = useMemo(() => {
        const highest = timelineSeries.reduce(
            (m, pt) => Math.max(m, pt.physical, pt.digital, pt.service),
            0,
        );
        return highest > 0 ? highest * 1.15 : 100000;
    }, [timelineSeries]);

    const getPoints = (key: 'physical' | 'digital' | 'service') =>
        timelineSeries.map((pt, idx) => ({
            x:
                56 +
                (idx * (chartWidth - 86)) /
                    Math.max(1, timelineSeries.length - 1),
            y: chartHeight - 30 - (pt[key] / maxVal) * (chartHeight - 58),
        }));

    const buildSmoothPath = (key: 'physical' | 'digital' | 'service') => {
        const pts = getPoints(key);
        return pts.reduce((acc, pt, i, arr) => {
            if (i === 0) return `M ${pt.x},${pt.y}`;
            const prev = arr[i - 1];
            const cx1 = prev.x + (pt.x - prev.x) * 0.42;
            const cy1 = prev.y;
            const cx2 = prev.x + (pt.x - prev.x) * 0.58;
            const cy2 = pt.y;
            return `${acc} C ${cx1},${cy1} ${cx2},${cy2} ${pt.x},${pt.y}`;
        }, '');
    };

    const buildSmoothArea = (key: 'physical' | 'digital' | 'service') => {
        const pts = getPoints(key);
        const line = buildSmoothPath(key);
        const firstX = pts[0].x;
        const lastX = pts[pts.length - 1].x;
        const baseY = chartHeight - 30;
        return `${line} L ${lastX},${baseY} L ${firstX},${baseY} Z`;
    };

    return (
        <>
            <Head title="Boshqaruv paneli" />

            <div className="adm-shell">
                {/* LEFT SIDEBAR */}
                <aside className="adm-sidebar">
                    <div className="adm-brand-row">
                        <a href="/" className="adm-brand">
                            <span className="adm-brand-mark">
                                <DashIcon name="leaf" size={16} />
                            </span>
                            <strong>
                                222<span>Naturals</span>
                            </strong>
                        </a>
                    </div>

                    <div className="adm-nav-group">
                        <span className="adm-nav-label">Menyu</span>
                        <button
                            type="button"
                            className={`adm-nav-item ${activeSection === 'overview' ? 'active' : ''}`}
                            onClick={() => setActiveSection('overview')}
                        >
                            <DashIcon name="grid" size={16} />
                            <span>Umumiy</span>
                        </button>
                        <button
                            type="button"
                            className={`adm-nav-item ${activeSection === 'catalog' ? 'active' : ''}`}
                            onClick={() => setActiveSection('catalog')}
                        >
                            <DashIcon name="box" size={16} />
                            <span>Katalog</span>
                            <em className="adm-nav-count">
                                {physicalList.length +
                                    digitalList.length +
                                    serviceList.length}
                            </em>
                        </button>
                        <button
                            type="button"
                            className={`adm-nav-item ${activeSection === 'orders' ? 'active' : ''}`}
                            onClick={() => setActiveSection('orders')}
                        >
                            <DashIcon name="orders" size={16} />
                            <span>Buyurtmalar</span>
                            <em className="adm-nav-count">{orders.length}</em>
                        </button>
                        <button
                            type="button"
                            className={`adm-nav-item ${activeSection === 'schedule' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveSection('schedule');
                                setActivePillar('service');
                            }}
                        >
                            <DashIcon name="calendar" size={16} />
                            <span>Jadval</span>
                            <em className="adm-nav-count">
                                {serviceList.length}
                            </em>
                        </button>
                        <button
                            type="button"
                            className={`adm-nav-item ${activeSection === 'finance' ? 'active' : ''}`}
                            onClick={() => setActiveSection('finance')}
                        >
                            <DashIcon name="wallet" size={16} />
                            <span>Moliya</span>
                        </button>
                    </div>

                    <div className="adm-nav-group">
                        <span className="adm-nav-label">Bo‘limlar</span>
                        <button
                            type="button"
                            className={`adm-segment-shortcut ${activeSection === 'catalog' && activePillar === 'physical' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveSection('catalog');
                                setActivePillar('physical');
                            }}
                        >
                            <span className="dot dot--forest" />
                            <span>Fizik</span>
                            <b>{physicalList.length}</b>
                        </button>
                        <button
                            type="button"
                            className={`adm-segment-shortcut ${activeSection === 'catalog' && activePillar === 'digital' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveSection('catalog');
                                setActivePillar('digital');
                            }}
                        >
                            <span className="dot dot--terra" />
                            <span>Raqamli</span>
                            <b>{digitalList.length}</b>
                        </button>
                        <button
                            type="button"
                            className={`adm-segment-shortcut ${activeSection === 'catalog' && activePillar === 'service' ? 'active' : ''}`}
                            onClick={() => {
                                setActiveSection('catalog');
                                setActivePillar('service');
                            }}
                        >
                            <span className="dot dot--teal" />
                            <span>Xizmatlar</span>
                            <b>{serviceList.length}</b>
                        </button>
                    </div>

                    <div className="adm-sidebar-footer">
                        <a href="/" className="adm-storefront-link">
                            <DashIcon name="store" size={15} />
                            <span>Do‘konga o‘tish</span>
                            <DashIcon name="arrowUp" size={13} />
                        </a>
                        {auth?.user && (
                            <div className="adm-user-chip">
                                <div className="adm-avatar">
                                    {(auth.user.name || 'U')[0]}
                                </div>
                                <div>
                                    <b>{auth.user.name}</b>
                                    {auth.user.email && (
                                        <small>{auth.user.email}</small>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </aside>

                {/* MAIN WORKSPACE */}
                <div className="adm-main">
                    {/* TOPBAR */}
                    <header className="adm-topbar">
                        <div className="adm-search-bar">
                            <DashIcon name="search" size={15} />
                            <input
                                value={globalSearch}
                                onChange={(e) =>
                                    setGlobalSearch(e.target.value)
                                }
                                placeholder="Qidiruv..."
                            />
                            {globalSearch && (
                                <button
                                    type="button"
                                    className="adm-clear-btn"
                                    onClick={() => setGlobalSearch('')}
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        <div className="adm-topbar-actions">
                            <div
                                className="adm-range-pills"
                                role="group"
                                aria-label="Vaqt oralig‘i"
                            >
                                {(
                                    [
                                        { id: 'today', label: 'Bugun' },
                                        { id: '7d', label: '7 kun' },
                                        { id: '30d', label: '30 kun' },
                                        { id: '1y', label: 'Yil' },
                                    ] as const
                                ).map((r) => (
                                    <button
                                        key={r.id}
                                        type="button"
                                        className={
                                            dateRange === r.id ? 'active' : ''
                                        }
                                        onClick={() => setDateRange(r.id)}
                                    >
                                        {r.label}
                                    </button>
                                ))}
                            </div>

                            {metrics.lowStockCount > 0 && (
                                <button
                                    type="button"
                                    className="adm-alert-pill"
                                    onClick={() => {
                                        setActiveSection('catalog');
                                        setActivePillar('physical');
                                        setPhysicalFilter('Kam qoldi');
                                    }}
                                >
                                    <DashIcon name="alert" size={14} />
                                    <span>
                                        {metrics.lowStockCount} kam qoldi
                                    </span>
                                </button>
                            )}

                            <button
                                type="button"
                                className="adm-primary-btn"
                                onClick={() => setAddModalOpen(true)}
                            >
                                <DashIcon name="plus" size={15} />
                                <span>Qo‘shish</span>
                            </button>
                        </div>
                    </header>

                    {/* CONTENT BODY */}
                    <div className="adm-content">
                        {(activeSection === 'overview' ||
                            activeSection === 'finance') && (
                            <>
                                {/* SECTION HEADER */}
                                <div className="adm-page-head">
                                    <h1>Umumiy ko‘rsatkichlar</h1>
                                </div>

                                {/* LIVE REVENUE BREAKDOWN CARDS */}
                                <div className="adm-kpi-grid">
                                    <article className="adm-card adm-kpi-card">
                                        <div className="adm-kpi-top">
                                            <span className="adm-tag adm-tag--sage">
                                                <DashIcon
                                                    name="box"
                                                    size={13}
                                                />{' '}
                                                Fizik
                                            </span>
                                        </div>
                                        <strong className="adm-metric-num">
                                            {formatUzs(metrics.physRev)}
                                        </strong>
                                        <div className="adm-kpi-foot">
                                            <span>
                                                SKU:{' '}
                                                <b>{physicalList.length}</b>
                                            </span>
                                            <span>
                                                Ombor:{' '}
                                                <b>{metrics.totalStock}</b>
                                            </span>
                                        </div>
                                    </article>

                                    <article className="adm-card adm-kpi-card">
                                        <div className="adm-kpi-top">
                                            <span className="adm-tag adm-tag--terra">
                                                <DashIcon
                                                    name="cloud"
                                                    size={13}
                                                />{' '}
                                                Raqamli
                                            </span>
                                        </div>
                                        <strong className="adm-metric-num">
                                            {formatUzs(metrics.digRev)}
                                        </strong>
                                        <div className="adm-kpi-foot">
                                            <span>
                                                Fayllar:{' '}
                                                <b>{digitalList.length}</b>
                                            </span>
                                            <span>
                                                Yuklama:{' '}
                                                <b>{metrics.downloadedCount}</b>
                                            </span>
                                        </div>
                                    </article>

                                    <article className="adm-card adm-kpi-card">
                                        <div className="adm-kpi-top">
                                            <span className="adm-tag adm-tag--sage">
                                                <DashIcon
                                                    name="calendar"
                                                    size={13}
                                                />{' '}
                                                Xizmatlar
                                            </span>
                                        </div>
                                        <strong className="adm-metric-num">
                                            {formatUzs(metrics.srvComm)}
                                        </strong>
                                        <div className="adm-kpi-foot">
                                            <span>
                                                Yalpi:{' '}
                                                <b>
                                                    {formatUzs(
                                                        metrics.srvGross,
                                                    )}
                                                </b>
                                            </span>
                                            <span>
                                                Bandlik:{' '}
                                                <b>{metrics.occupancy}%</b>
                                            </span>
                                        </div>
                                    </article>
                                </div>

                                {/* SECONDARY METRIC COUNTERS ROW */}
                                <div className="adm-kpi-grid adm-kpi-grid--secondary">
                                    <article className="adm-card adm-counter-card">
                                        <div className="adm-counter-head">
                                            <span>Buyurtmalar</span>
                                            <b>
                                                {metrics.totalOrders.toLocaleString(
                                                    'uz-UZ',
                                                )}
                                            </b>
                                        </div>
                                        <div className="adm-split-bars">
                                            <div>
                                                <small>Fizik</small>
                                                <strong>
                                                    {metrics.deliveredCount}
                                                </strong>
                                            </div>
                                            <div>
                                                <small>Raqamli</small>
                                                <strong>
                                                    {metrics.downloadedCount}
                                                </strong>
                                            </div>
                                            <div>
                                                <small>Xizmat</small>
                                                <strong>
                                                    {metrics.completedSessions}
                                                </strong>
                                            </div>
                                        </div>
                                    </article>

                                    <article className="adm-card adm-counter-card">
                                        <div className="adm-counter-head">
                                            <span>Aylanma (GMV)</span>
                                            <b className="text-forest">
                                                {formatUzs(metrics.gmv)}
                                            </b>
                                        </div>
                                        <div className="adm-margin-strip">
                                            <div>
                                                <small>Sof foyda</small>
                                                <strong className="text-terra">
                                                    {formatUzs(
                                                        metrics.netMargin,
                                                    )}
                                                </strong>
                                            </div>
                                            <div>
                                                <small>Hamkor ulushi</small>
                                                <strong>
                                                    {formatUzs(
                                                        Math.max(
                                                            0,
                                                            metrics.gmv -
                                                                metrics.netMargin,
                                                        ),
                                                    )}
                                                </strong>
                                            </div>
                                        </div>
                                    </article>

                                    <article className="adm-card adm-counter-card">
                                        <div className="adm-counter-head">
                                            <span>Bandlik</span>
                                            <b>{metrics.occupancy}%</b>
                                        </div>
                                        <div className="adm-occupancy-bar">
                                            <i
                                                style={{
                                                    width: `${metrics.occupancy}%`,
                                                }}
                                            />
                                        </div>
                                        <div className="adm-occupancy-meta">
                                            <span>
                                                Slotlar:{' '}
                                                <b>
                                                    {metrics.totalBooked}/
                                                    {metrics.totalCap}
                                                </b>
                                            </span>
                                            <span>
                                                Xizmatlar:{' '}
                                                <b>{serviceList.length}</b>
                                            </span>
                                        </div>
                                    </article>
                                </div>

                                {/* INTERACTIVE HYBRID CHART */}
                                <section className="adm-card adm-chart-card">
                                    <div className="adm-chart-header">
                                        <h2>Daromad dinamikasi</h2>
                                        <div className="adm-chart-chips">
                                            {(
                                                [
                                                    {
                                                        id: 'all',
                                                        label: 'Barchasi',
                                                    },
                                                    {
                                                        id: 'physical',
                                                        label: 'Fizik',
                                                    },
                                                    {
                                                        id: 'digital',
                                                        label: 'Raqamli',
                                                    },
                                                    {
                                                        id: 'service',
                                                        label: 'Xizmatlar',
                                                    },
                                                ] as const
                                            ).map((chip) => (
                                                <button
                                                    key={chip.id}
                                                    type="button"
                                                    className={
                                                        chartFilter === chip.id
                                                            ? 'active'
                                                            : ''
                                                    }
                                                    onClick={() =>
                                                        setChartFilter(chip.id)
                                                    }
                                                >
                                                    {chip.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="adm-chart-Stage">
                                        <svg
                                            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                                            className="adm-svg-chart"
                                        >
                                            <defs>
                                                <linearGradient
                                                    id="gradPhys"
                                                    x1="0"
                                                    y1="0"
                                                    x2="0"
                                                    y2="1"
                                                >
                                                    <stop
                                                        offset="0%"
                                                        stopColor="#1E4D2B"
                                                        stopOpacity="0.16"
                                                    />
                                                    <stop
                                                        offset="100%"
                                                        stopColor="#1E4D2B"
                                                        stopOpacity="0.0"
                                                    />
                                                </linearGradient>
                                                <linearGradient
                                                    id="gradSrv"
                                                    x1="0"
                                                    y1="0"
                                                    x2="0"
                                                    y2="1"
                                                >
                                                    <stop
                                                        offset="0%"
                                                        stopColor="#E76F51"
                                                        stopOpacity="0.14"
                                                    />
                                                    <stop
                                                        offset="100%"
                                                        stopColor="#E76F51"
                                                        stopOpacity="0.0"
                                                    />
                                                </linearGradient>
                                            </defs>

                                            {[0, 0.25, 0.5, 0.75, 1].map(
                                                (ratio) => {
                                                    const val = Math.round(
                                                        maxVal * ratio,
                                                    );
                                                    const y =
                                                        chartHeight -
                                                        30 -
                                                        ratio *
                                                            (chartHeight - 58);
                                                    return (
                                                        <g key={ratio}>
                                                            <line
                                                                x1="56"
                                                                y1={y}
                                                                x2={
                                                                    chartWidth -
                                                                    30
                                                                }
                                                                y2={y}
                                                                stroke="#EEF1EE"
                                                                strokeDasharray="3 3"
                                                            />
                                                            <text
                                                                x="8"
                                                                y={y + 4}
                                                                fill="#98A2B3"
                                                                fontSize="10.5"
                                                                fontWeight="500"
                                                            >
                                                                {val >= 1000
                                                                    ? `${Math.round(val / 1000)}k`
                                                                    : val}
                                                            </text>
                                                        </g>
                                                    );
                                                },
                                            )}

                                            {(chartFilter === 'all' ||
                                                chartFilter === 'physical') && (
                                                <>
                                                    <path
                                                        d={buildSmoothArea(
                                                            'physical',
                                                        )}
                                                        fill="url(#gradPhys)"
                                                    />
                                                    <path
                                                        d={buildSmoothPath(
                                                            'physical',
                                                        )}
                                                        fill="none"
                                                        stroke="#1E4D2B"
                                                        strokeWidth="2.2"
                                                        strokeLinecap="round"
                                                    />
                                                </>
                                            )}

                                            {(chartFilter === 'all' ||
                                                chartFilter === 'service') && (
                                                <>
                                                    <path
                                                        d={buildSmoothArea(
                                                            'service',
                                                        )}
                                                        fill="url(#gradSrv)"
                                                    />
                                                    <path
                                                        d={buildSmoothPath(
                                                            'service',
                                                        )}
                                                        fill="none"
                                                        stroke="#E76F51"
                                                        strokeWidth="2.1"
                                                        strokeLinecap="round"
                                                    />
                                                </>
                                            )}

                                            {(chartFilter === 'all' ||
                                                chartFilter === 'digital') && (
                                                <path
                                                    d={buildSmoothPath(
                                                        'digital',
                                                    )}
                                                    fill="none"
                                                    stroke="#2A9D8F"
                                                    strokeWidth="2"
                                                    strokeDasharray="5 4"
                                                    strokeLinecap="round"
                                                />
                                            )}

                                            {timelineSeries.map((pt, idx) => {
                                                const x =
                                                    56 +
                                                    (idx * (chartWidth - 86)) /
                                                        Math.max(
                                                            1,
                                                            timelineSeries.length -
                                                                1,
                                                        );
                                                const yPhys =
                                                    chartHeight -
                                                    30 -
                                                    (pt.physical / maxVal) *
                                                        (chartHeight - 58);
                                                const ySrv =
                                                    chartHeight -
                                                    30 -
                                                    (pt.service / maxVal) *
                                                        (chartHeight - 58);
                                                const yDig =
                                                    chartHeight -
                                                    30 -
                                                    (pt.digital / maxVal) *
                                                        (chartHeight - 58);
                                                return (
                                                    <g
                                                        key={pt.dateKey}
                                                        onMouseEnter={() =>
                                                            setHoveredPoint(idx)
                                                        }
                                                        onMouseLeave={() =>
                                                            setHoveredPoint(
                                                                null,
                                                            )
                                                        }
                                                        style={{
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        <rect
                                                            x={x - 24}
                                                            y="0"
                                                            width="48"
                                                            height={chartHeight}
                                                            fill="transparent"
                                                        />
                                                        {hoveredPoint ===
                                                            idx && (
                                                            <line
                                                                x1={x}
                                                                y1="16"
                                                                x2={x}
                                                                y2={
                                                                    chartHeight -
                                                                    30
                                                                }
                                                                stroke="#CBD5E1"
                                                                strokeWidth="1"
                                                                strokeDasharray="2 2"
                                                            />
                                                        )}
                                                        {(chartFilter ===
                                                            'all' ||
                                                            chartFilter ===
                                                                'physical') && (
                                                            <circle
                                                                cx={x}
                                                                cy={yPhys}
                                                                r={
                                                                    hoveredPoint ===
                                                                    idx
                                                                        ? 5
                                                                        : 3.5
                                                                }
                                                                fill="#1E4D2B"
                                                                stroke="#fff"
                                                                strokeWidth="1.8"
                                                            />
                                                        )}
                                                        {(chartFilter ===
                                                            'all' ||
                                                            chartFilter ===
                                                                'service') && (
                                                            <circle
                                                                cx={x}
                                                                cy={ySrv}
                                                                r={
                                                                    hoveredPoint ===
                                                                    idx
                                                                        ? 5
                                                                        : 3.5
                                                                }
                                                                fill="#E76F51"
                                                                stroke="#fff"
                                                                strokeWidth="1.8"
                                                            />
                                                        )}
                                                        {(chartFilter ===
                                                            'all' ||
                                                            chartFilter ===
                                                                'digital') && (
                                                            <circle
                                                                cx={x}
                                                                cy={yDig}
                                                                r={
                                                                    hoveredPoint ===
                                                                    idx
                                                                        ? 5
                                                                        : 3.5
                                                                }
                                                                fill="#2A9D8F"
                                                                stroke="#fff"
                                                                strokeWidth="1.8"
                                                            />
                                                        )}
                                                        <text
                                                            x={x}
                                                            y={chartHeight - 8}
                                                            textAnchor="middle"
                                                            fill="#667085"
                                                            fontSize="11.5"
                                                            fontWeight="500"
                                                        >
                                                            {pt.label}
                                                        </text>
                                                    </g>
                                                );
                                            })}
                                        </svg>

                                        {hoveredPoint !== null && (
                                            <div className="adm-chart-tooltip">
                                                <strong>
                                                    {
                                                        timelineSeries[
                                                            hoveredPoint
                                                        ].dateKey
                                                    }{' '}
                                                    (
                                                    {
                                                        timelineSeries[
                                                            hoveredPoint
                                                        ].label
                                                    }
                                                    )
                                                </strong>
                                                <span>
                                                    <i className="dot dot--forest" />{' '}
                                                    Fizik:{' '}
                                                    <b>
                                                        {formatUzs(
                                                            timelineSeries[
                                                                hoveredPoint
                                                            ].physical,
                                                        )}
                                                    </b>
                                                </span>
                                                <span>
                                                    <i className="dot dot--terra" />{' '}
                                                    Xizmatlar:{' '}
                                                    <b>
                                                        {formatUzs(
                                                            timelineSeries[
                                                                hoveredPoint
                                                            ].service,
                                                        )}
                                                    </b>
                                                </span>
                                                <span>
                                                    <i className="dot dot--teal" />{' '}
                                                    Raqamli:{' '}
                                                    <b>
                                                        {formatUzs(
                                                            timelineSeries[
                                                                hoveredPoint
                                                            ].digital,
                                                        )}
                                                    </b>
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </section>
                            </>
                        )}

                        {/* B. TRI-PILLAR INVENTORY & CATALOG MANAGEMENT */}
                        {(activeSection === 'overview' ||
                            activeSection === 'catalog' ||
                            activeSection === 'schedule') && (
                            <section className="adm-card adm-table-section">
                                <div className="adm-table-head">
                                    <h2>Katalog</h2>

                                    <div
                                        className="adm-pillar-tabs"
                                        role="tablist"
                                    >
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={
                                                activePillar === 'physical'
                                            }
                                            className={
                                                activePillar === 'physical'
                                                    ? 'active'
                                                    : ''
                                            }
                                            onClick={() =>
                                                setActivePillar('physical')
                                            }
                                        >
                                            <DashIcon name="box" size={14} />
                                            <span>Fizik</span>
                                            <em>{filteredPhysical.length}</em>
                                        </button>
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={
                                                activePillar === 'digital'
                                            }
                                            className={
                                                activePillar === 'digital'
                                                    ? 'active'
                                                    : ''
                                            }
                                            onClick={() =>
                                                setActivePillar('digital')
                                            }
                                        >
                                            <DashIcon name="cloud" size={14} />
                                            <span>Raqamli</span>
                                            <em>{filteredDigital.length}</em>
                                        </button>
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={
                                                activePillar === 'service'
                                            }
                                            className={
                                                activePillar === 'service'
                                                    ? 'active'
                                                    : ''
                                            }
                                            onClick={() =>
                                                setActivePillar('service')
                                            }
                                        >
                                            <DashIcon
                                                name="calendar"
                                                size={14}
                                            />
                                            <span>Xizmatlar</span>
                                            <em>{filteredService.length}</em>
                                        </button>
                                    </div>
                                </div>

                                {/* VIEW 1: FIZIK MAHSULOTLAR */}
                                {activePillar === 'physical' && (
                                    <>
                                        <div className="adm-table-toolbar">
                                            <div className="adm-inline-search">
                                                <DashIcon
                                                    name="search"
                                                    size={14}
                                                />
                                                <input
                                                    value={physicalSearch}
                                                    onChange={(e) =>
                                                        setPhysicalSearch(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="SKU, nom yoki brend..."
                                                />
                                                {physicalSearch && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setPhysicalSearch(
                                                                '',
                                                            )
                                                        }
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>
                                            <div className="adm-toolbar-right">
                                                <div className="adm-mini-Segment">
                                                    {(
                                                        [
                                                            'all',
                                                            'Omborxonada',
                                                            'Kuryerda',
                                                            'Kam qoldi',
                                                        ] as const
                                                    ).map((st) => (
                                                        <button
                                                            key={st}
                                                            type="button"
                                                            className={
                                                                physicalFilter ===
                                                                st
                                                                    ? 'active'
                                                                    : ''
                                                            }
                                                            onClick={() =>
                                                                setPhysicalFilter(
                                                                    st,
                                                                )
                                                            }
                                                        >
                                                            {st === 'all'
                                                                ? 'Barchasi'
                                                                : st}
                                                        </button>
                                                    ))}
                                                </div>
                                                <span className="adm-result-count">
                                                    {filteredPhysical.length}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="adm-table-wrap">
                                            <table className="adm-table">
                                                <thead>
                                                    <tr>
                                                        <th>Mahsulot</th>
                                                        <th>SKU</th>
                                                        <th>Qoldiq</th>
                                                        <th>Holat</th>
                                                        <th>Narx</th>
                                                        <th>Sotuv</th>
                                                        <th>Amallar</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {filteredPhysical.length ===
                                                    0 ? (
                                                        <tr>
                                                            <td
                                                                colSpan={7}
                                                                className="adm-empty-row"
                                                            >
                                                                {physicalList.length ===
                                                                0 ? (
                                                                    <>
                                                                        Ma’lumot
                                                                        yo‘q.
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setNewKind(
                                                                                    'physical',
                                                                                );
                                                                                setAddModalOpen(
                                                                                    true,
                                                                                );
                                                                            }}
                                                                        >
                                                                            +
                                                                            Qo‘shish
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        Topilmadi.
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setPhysicalSearch(
                                                                                    '',
                                                                                );
                                                                                setPhysicalFilter(
                                                                                    'all',
                                                                                );
                                                                                setGlobalSearch(
                                                                                    '',
                                                                                );
                                                                            }}
                                                                        >
                                                                            Tozalash
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        filteredPhysical.map(
                                                            (item) => {
                                                                const pct =
                                                                    Math.min(
                                                                        100,
                                                                        Math.round(
                                                                            (item.stock /
                                                                                Math.max(
                                                                                    1,
                                                                                    item.maxStock,
                                                                                )) *
                                                                                100,
                                                                        ),
                                                                    );
                                                                const isLow =
                                                                    item.stock <=
                                                                    10;
                                                                return (
                                                                    <tr
                                                                        key={
                                                                            item.id
                                                                        }
                                                                        onClick={() =>
                                                                            setInspectItem(
                                                                                item,
                                                                            )
                                                                        }
                                                                    >
                                                                        <td>
                                                                            <div className="adm-prod-cell">
                                                                                {item.image && (
                                                                                    <img
                                                                                        src={
                                                                                            item.image
                                                                                        }
                                                                                        alt={
                                                                                            item.title
                                                                                        }
                                                                                    />
                                                                                )}
                                                                                <div>
                                                                                    <b>
                                                                                        {
                                                                                            item.title
                                                                                        }
                                                                                    </b>
                                                                                    <small>
                                                                                        {
                                                                                            item.vendor
                                                                                        }
                                                                                    </small>
                                                                                </div>
                                                                            </div>
                                                                        </td>
                                                                        <td>
                                                                            <code className="adm-sku">
                                                                                {
                                                                                    item.sku
                                                                                }
                                                                            </code>
                                                                            <small className="adm-cell-sub">
                                                                                {
                                                                                    item.warehouse
                                                                                }
                                                                            </small>
                                                                        </td>
                                                                        <td>
                                                                            <div className="adm-stock-cell">
                                                                                <div className="adm-stock-top">
                                                                                    <b
                                                                                        className={
                                                                                            isLow
                                                                                                ? 'text-terra'
                                                                                                : ''
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            item.stock
                                                                                        }
                                                                                    </b>
                                                                                    <span>
                                                                                        /{' '}
                                                                                        {
                                                                                            item.maxStock
                                                                                        }
                                                                                    </span>
                                                                                </div>
                                                                                <div className="adm-stock-bar">
                                                                                    <i
                                                                                        className={
                                                                                            isLow
                                                                                                ? 'bar-terra'
                                                                                                : 'bar-forest'
                                                                                        }
                                                                                        style={{
                                                                                            width: `${pct}%`,
                                                                                        }}
                                                                                    />
                                                                                </div>
                                                                            </div>
                                                                        </td>
                                                                        <td>
                                                                            <span
                                                                                className={`adm-status-badge ${isLow ? 'badge-terra' : 'badge-sage'}`}
                                                                            >
                                                                                <span className="status-dot" />{' '}
                                                                                {
                                                                                    item.courierStatus
                                                                                }
                                                                            </span>
                                                                        </td>
                                                                        <td className="adm-num">
                                                                            {formatUzs(
                                                                                item.price,
                                                                            )}
                                                                        </td>
                                                                        <td className="adm-num">
                                                                            {
                                                                                item.sales
                                                                            }
                                                                        </td>
                                                                        <td
                                                                            onClick={(
                                                                                e,
                                                                            ) =>
                                                                                e.stopPropagation()
                                                                            }
                                                                        >
                                                                            <div className="adm-row-actions">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        adjustPhysicalStock(
                                                                                            item.id,
                                                                                            -1,
                                                                                        )
                                                                                    }
                                                                                    title="Kamaytirish"
                                                                                >
                                                                                    −
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        adjustPhysicalStock(
                                                                                            item.id,
                                                                                            5,
                                                                                        )
                                                                                    }
                                                                                    title="+5 qo‘shish"
                                                                                >
                                                                                    +5
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    className="inspect-btn"
                                                                                    onClick={() =>
                                                                                        setInspectItem(
                                                                                            item,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Ko‘rish
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        deleteCatalogItem(
                                                                                            item,
                                                                                        )
                                                                                    }
                                                                                    title="O‘chirish"
                                                                                >
                                                                                    <DashIcon
                                                                                        name="trash"
                                                                                        size={
                                                                                            13
                                                                                        }
                                                                                    />
                                                                                </button>
                                                                            </div>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            },
                                                        )
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}

                                {/* VIEW 2: RAQAMLI MAHSULOTLAR */}
                                {activePillar === 'digital' && (
                                    <>
                                        <div className="adm-table-toolbar">
                                            <div className="adm-inline-search">
                                                <DashIcon
                                                    name="search"
                                                    size={14}
                                                />
                                                <input
                                                    value={digitalSearch}
                                                    onChange={(e) =>
                                                        setDigitalSearch(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Nom, SKU yoki kalit..."
                                                />
                                                {digitalSearch && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDigitalSearch('')
                                                        }
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>
                                            <div className="adm-toolbar-right">
                                                <div className="adm-mini-Segment">
                                                    {(
                                                        [
                                                            'all',
                                                            'MP3 Audio',
                                                            'PDF Kitob',
                                                            'Full HD Kurs',
                                                        ] as const
                                                    ).map((fmt) => (
                                                        <button
                                                            key={fmt}
                                                            type="button"
                                                            className={
                                                                digitalFilter ===
                                                                fmt
                                                                    ? 'active'
                                                                    : ''
                                                            }
                                                            onClick={() =>
                                                                setDigitalFilter(
                                                                    fmt,
                                                                )
                                                            }
                                                        >
                                                            {fmt === 'all'
                                                                ? 'Barchasi'
                                                                : fmt}
                                                        </button>
                                                    ))}
                                                </div>
                                                <span className="adm-result-count">
                                                    {filteredDigital.length}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="adm-table-wrap">
                                            <table className="adm-table">
                                                <thead>
                                                    <tr>
                                                        <th>Aktiv</th>
                                                        <th>Format</th>
                                                        <th>Kalit</th>
                                                        <th>Yuklama</th>
                                                        <th>Narx</th>
                                                        <th>Amallar</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {filteredDigital.length ===
                                                    0 ? (
                                                        <tr>
                                                            <td
                                                                colSpan={6}
                                                                className="adm-empty-row"
                                                            >
                                                                {digitalList.length ===
                                                                0 ? (
                                                                    <>
                                                                        Ma’lumot
                                                                        yo‘q.
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setNewKind(
                                                                                    'digital',
                                                                                );
                                                                                setAddModalOpen(
                                                                                    true,
                                                                                );
                                                                            }}
                                                                        >
                                                                            +
                                                                            Qo‘shish
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        Topilmadi.
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setDigitalSearch(
                                                                                    '',
                                                                                );
                                                                                setDigitalFilter(
                                                                                    'all',
                                                                                );
                                                                                setGlobalSearch(
                                                                                    '',
                                                                                );
                                                                            }}
                                                                        >
                                                                            Tozalash
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        filteredDigital.map(
                                                            (item) => (
                                                                <tr
                                                                    key={
                                                                        item.id
                                                                    }
                                                                    onClick={() =>
                                                                        setInspectItem(
                                                                            item,
                                                                        )
                                                                    }
                                                                >
                                                                    <td>
                                                                        <div className="adm-prod-cell">
                                                                            {item.image && (
                                                                                <img
                                                                                    src={
                                                                                        item.image
                                                                                    }
                                                                                    alt={
                                                                                        item.title
                                                                                    }
                                                                                />
                                                                            )}
                                                                            <div>
                                                                                <b>
                                                                                    {
                                                                                        item.title
                                                                                    }
                                                                                </b>
                                                                                <small>
                                                                                    {
                                                                                        item.vendor
                                                                                    }{' '}
                                                                                    ·{' '}
                                                                                    {
                                                                                        item.sku
                                                                                    }
                                                                                </small>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                    <td>
                                                                        <span className="adm-status-badge badge-sage">
                                                                            <span className="status-dot" />{' '}
                                                                            {
                                                                                item.format
                                                                            }
                                                                        </span>
                                                                        <small className="adm-cell-sub">
                                                                            {
                                                                                item.fileSize
                                                                            }
                                                                        </small>
                                                                    </td>
                                                                    <td>
                                                                        <code className="adm-sku">
                                                                            {
                                                                                item.apiKey
                                                                            }
                                                                        </code>
                                                                        <small className="adm-cell-sub">
                                                                            {
                                                                                item.licenseType
                                                                            }
                                                                        </small>
                                                                    </td>
                                                                    <td className="adm-num">
                                                                        <b>
                                                                            {
                                                                                item.downloads
                                                                            }
                                                                        </b>
                                                                    </td>
                                                                    <td className="adm-num">
                                                                        {formatUzs(
                                                                            item.price,
                                                                        )}
                                                                    </td>
                                                                    <td
                                                                        onClick={(
                                                                            e,
                                                                        ) =>
                                                                            e.stopPropagation()
                                                                        }
                                                                    >
                                                                        <div className="adm-row-actions">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    regenerateApiKey(
                                                                                        item.id,
                                                                                    )
                                                                                }
                                                                                title="API kalitni yangilash"
                                                                            >
                                                                                <DashIcon
                                                                                    name="refresh"
                                                                                    size={
                                                                                        13
                                                                                    }
                                                                                />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                className="inspect-btn"
                                                                                onClick={() =>
                                                                                    setInspectItem(
                                                                                        item,
                                                                                    )
                                                                                }
                                                                            >
                                                                                Ko‘rish
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    deleteCatalogItem(
                                                                                        item,
                                                                                    )
                                                                                }
                                                                                title="O‘chirish"
                                                                            >
                                                                                <DashIcon
                                                                                    name="trash"
                                                                                    size={
                                                                                        13
                                                                                    }
                                                                                />
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ),
                                                        )
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}

                                {/* VIEW 3: XIZMATLAR (EXPERT SERVICES) */}
                                {activePillar === 'service' && (
                                    <>
                                        <div className="adm-table-toolbar">
                                            <div className="adm-inline-search">
                                                <DashIcon
                                                    name="search"
                                                    size={14}
                                                />
                                                <input
                                                    value={serviceSearch}
                                                    onChange={(e) =>
                                                        setServiceSearch(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Xizmat yoki mutaxassis..."
                                                />
                                                {serviceSearch && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setServiceSearch('')
                                                        }
                                                    >
                                                        ✕
                                                    </button>
                                                )}
                                            </div>
                                            <div className="adm-toolbar-right">
                                                <div className="adm-mini-Segment">
                                                    {(
                                                        [
                                                            'all',
                                                            'Offline',
                                                            'Onlayn',
                                                        ] as const
                                                    ).map((md) => (
                                                        <button
                                                            key={md}
                                                            type="button"
                                                            className={
                                                                serviceFilter ===
                                                                md
                                                                    ? 'active'
                                                                    : ''
                                                            }
                                                            onClick={() =>
                                                                setServiceFilter(
                                                                    md,
                                                                )
                                                            }
                                                        >
                                                            {md === 'all'
                                                                ? 'Barchasi'
                                                                : md}
                                                        </button>
                                                    ))}
                                                </div>
                                                <span className="adm-result-count">
                                                    {filteredService.length}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="adm-table-wrap">
                                            <table className="adm-table">
                                                <thead>
                                                    <tr>
                                                        <th>Xizmat</th>
                                                        <th>Format</th>
                                                        <th>Bandlik</th>
                                                        <th>Ulush</th>
                                                        <th>Keyingi vaqt</th>
                                                        <th>Narx</th>
                                                        <th>Amallar</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {filteredService.length ===
                                                    0 ? (
                                                        <tr>
                                                            <td
                                                                colSpan={7}
                                                                className="adm-empty-row"
                                                            >
                                                                {serviceList.length ===
                                                                0 ? (
                                                                    <>
                                                                        Ma’lumot
                                                                        yo‘q.
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setNewKind(
                                                                                    'service',
                                                                                );
                                                                                setAddModalOpen(
                                                                                    true,
                                                                                );
                                                                            }}
                                                                        >
                                                                            +
                                                                            Qo‘shish
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        Topilmadi.
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setServiceSearch(
                                                                                    '',
                                                                                );
                                                                                setServiceFilter(
                                                                                    'all',
                                                                                );
                                                                                setGlobalSearch(
                                                                                    '',
                                                                                );
                                                                            }}
                                                                        >
                                                                            Tozalash
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        filteredService.map(
                                                            (item) => {
                                                                const occ =
                                                                    Math.round(
                                                                        (item.bookedSlots /
                                                                            Math.max(
                                                                                1,
                                                                                item.totalSlots,
                                                                            )) *
                                                                            100,
                                                                    );
                                                                const payout =
                                                                    Math.round(
                                                                        item.price *
                                                                            (1 -
                                                                                item.commissionRate /
                                                                                    100),
                                                                    );
                                                                return (
                                                                    <tr
                                                                        key={
                                                                            item.id
                                                                        }
                                                                        onClick={() =>
                                                                            setInspectItem(
                                                                                item,
                                                                            )
                                                                        }
                                                                    >
                                                                        <td>
                                                                            <div className="adm-prod-cell">
                                                                                {item.image && (
                                                                                    <img
                                                                                        src={
                                                                                            item.image
                                                                                        }
                                                                                        alt={
                                                                                            item.title
                                                                                        }
                                                                                    />
                                                                                )}
                                                                                <div>
                                                                                    <b>
                                                                                        {
                                                                                            item.title
                                                                                        }
                                                                                    </b>
                                                                                    <small>
                                                                                        {
                                                                                            item.specialist
                                                                                        }
                                                                                    </small>
                                                                                </div>
                                                                            </div>
                                                                        </td>
                                                                        <td>
                                                                            <b>
                                                                                {
                                                                                    item.duration
                                                                                }
                                                                            </b>
                                                                            <small className="adm-cell-sub">
                                                                                {
                                                                                    item.mode
                                                                                }
                                                                            </small>
                                                                        </td>
                                                                        <td>
                                                                            <div className="adm-stock-cell">
                                                                                <div className="adm-stock-top">
                                                                                    <b>
                                                                                        {
                                                                                            item.bookedSlots
                                                                                        }
                                                                                        /
                                                                                        {
                                                                                            item.totalSlots
                                                                                        }
                                                                                    </b>
                                                                                    <span>
                                                                                        {
                                                                                            occ
                                                                                        }
                                                                                        %
                                                                                    </span>
                                                                                </div>
                                                                                <div className="adm-stock-bar">
                                                                                    <i
                                                                                        className="bar-forest"
                                                                                        style={{
                                                                                            width: `${occ}%`,
                                                                                        }}
                                                                                    />
                                                                                </div>
                                                                            </div>
                                                                        </td>
                                                                        <td>
                                                                            <b>
                                                                                {formatUzs(
                                                                                    payout,
                                                                                )}
                                                                            </b>
                                                                            <small className="adm-cell-sub">
                                                                                Komissiya:{' '}
                                                                                {
                                                                                    item.commissionRate
                                                                                }
                                                                                %
                                                                            </small>
                                                                        </td>
                                                                        <td>
                                                                            <span className="adm-status-badge badge-sage">
                                                                                <span className="status-dot" />{' '}
                                                                                {
                                                                                    item.nextSlot
                                                                                }
                                                                            </span>
                                                                            <small className="adm-cell-sub">
                                                                                {item.sessionLink.replace(
                                                                                    'https://',
                                                                                    '',
                                                                                )}
                                                                            </small>
                                                                        </td>
                                                                        <td className="adm-num">
                                                                            {formatUzs(
                                                                                item.price,
                                                                            )}
                                                                        </td>
                                                                        <td
                                                                            onClick={(
                                                                                e,
                                                                            ) =>
                                                                                e.stopPropagation()
                                                                            }
                                                                        >
                                                                            <div className="adm-row-actions">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        void copySessionLink(
                                                                                            item.sessionLink,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    <DashIcon
                                                                                        name="link"
                                                                                        size={
                                                                                            13
                                                                                        }
                                                                                    />
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    className="inspect-btn"
                                                                                    onClick={() =>
                                                                                        setInspectItem(
                                                                                            item,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Ko‘rish
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        deleteCatalogItem(
                                                                                            item,
                                                                                        )
                                                                                    }
                                                                                    title="O‘chirish"
                                                                                >
                                                                                    <DashIcon
                                                                                        name="trash"
                                                                                        size={
                                                                                            13
                                                                                        }
                                                                                    />
                                                                                </button>
                                                                            </div>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            },
                                                        )
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}
                            </section>
                        )}

                        {/* ORDERS & FULFILLMENT STREAM */}
                        {(activeSection === 'overview' ||
                            activeSection === 'orders') && (
                            <section className="adm-card adm-table-section">
                                <div className="adm-table-head">
                                    <h2>Buyurtmalar</h2>
                                </div>

                                <div className="adm-table-toolbar">
                                    <div className="adm-inline-search">
                                        <DashIcon name="search" size={14} />
                                        <input
                                            value={orderSearch}
                                            onChange={(e) =>
                                                setOrderSearch(e.target.value)
                                            }
                                            placeholder="ID, mijoz yoki telefon..."
                                        />
                                        {orderSearch && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setOrderSearch('')
                                                }
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                    <div className="adm-toolbar-right">
                                        <div className="adm-mini-Segment">
                                            {(
                                                [
                                                    'all',
                                                    'Yakunlandi',
                                                    'Yetkazilmoqda',
                                                    'Jarayonda',
                                                ] as const
                                            ).map((st) => (
                                                <button
                                                    key={st}
                                                    type="button"
                                                    className={
                                                        orderFilter === st
                                                            ? 'active'
                                                            : ''
                                                    }
                                                    onClick={() =>
                                                        setOrderFilter(st)
                                                    }
                                                >
                                                    {st === 'all'
                                                        ? 'Barchasi'
                                                        : st}
                                                </button>
                                            ))}
                                        </div>
                                        <span className="adm-result-count">
                                            {filteredOrders.length}
                                        </span>
                                    </div>
                                </div>

                                <div className="adm-table-wrap">
                                    <table className="adm-table">
                                        <thead>
                                            <tr>
                                                <th>ID</th>
                                                <th>Mijoz</th>
                                                <th>Pozitsiya</th>
                                                <th>Tafsilot</th>
                                                <th>To‘lov</th>
                                                <th>Summa</th>
                                                <th>Holat</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredOrders.length === 0 ? (
                                                <tr>
                                                    <td
                                                        colSpan={7}
                                                        className="adm-empty-row"
                                                    >
                                                        {orders.length === 0 ? (
                                                            'Buyurtmalar yo‘q.'
                                                        ) : (
                                                            <>
                                                                Topilmadi.
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setOrderSearch(
                                                                            '',
                                                                        );
                                                                        setOrderFilter(
                                                                            'all',
                                                                        );
                                                                        setGlobalSearch(
                                                                            '',
                                                                        );
                                                                    }}
                                                                >
                                                                    Tozalash
                                                                </button>
                                                            </>
                                                        )}
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredOrders.map((o) => (
                                                    <tr key={o.id}>
                                                        <td>
                                                            <code className="adm-sku">
                                                                {o.id}
                                                            </code>
                                                            <small className="adm-cell-sub">
                                                                {formatOrderTime(
                                                                    o.createdAt,
                                                                    o.time,
                                                                )}
                                                            </small>
                                                        </td>
                                                        <td>
                                                            <b>{o.customer}</b>
                                                            <small className="adm-cell-sub">
                                                                {o.phone}
                                                            </small>
                                                        </td>
                                                        <td>
                                                            <b>{o.itemTitle}</b>
                                                            <small className="adm-cell-sub">
                                                                {o.pillar ===
                                                                'physical'
                                                                    ? 'Fizik'
                                                                    : o.pillar ===
                                                                        'digital'
                                                                      ? 'Raqamli'
                                                                      : 'Xizmat'}
                                                            </small>
                                                        </td>
                                                        <td>
                                                            <span>
                                                                {o.fulfillment}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className="adm-pay-pill">
                                                                {o.payment}
                                                            </span>
                                                        </td>
                                                        <td className="adm-num">
                                                            <b>
                                                                {formatUzs(
                                                                    o.amount,
                                                                )}
                                                            </b>
                                                            <small className="adm-cell-sub text-forest">
                                                                +
                                                                {formatUzs(
                                                                    o.margin,
                                                                )}
                                                            </small>
                                                        </td>
                                                        <td>
                                                            <div className="adm-row-actions">
                                                                <button
                                                                    type="button"
                                                                    className={`adm-status-badge ${o.status === 'Yakunlandi' ? 'badge-sage' : 'badge-terra'}`}
                                                                    onClick={() => {
                                                                        setOrders(
                                                                            (
                                                                                prev,
                                                                            ) =>
                                                                                prev.map(
                                                                                    (
                                                                                        row,
                                                                                    ) =>
                                                                                        row.id ===
                                                                                        o.id
                                                                                            ? {
                                                                                                  ...row,
                                                                                                  status:
                                                                                                      row.status ===
                                                                                                      'Yakunlandi'
                                                                                                          ? 'Jarayonda'
                                                                                                          : 'Yakunlandi',
                                                                                              }
                                                                                            : row,
                                                                                ),
                                                                        );
                                                                        notify(
                                                                            `${o.id} yangilandi`,
                                                                        );
                                                                    }}
                                                                >
                                                                    <span className="status-dot" />{' '}
                                                                    {o.status}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        deleteOrder(
                                                                            o.id,
                                                                        )
                                                                    }
                                                                    title="O‘chirish"
                                                                >
                                                                    <DashIcon
                                                                        name="trash"
                                                                        size={
                                                                            13
                                                                        }
                                                                    />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        )}
                    </div>
                </div>

                {/* SLIDE-OVER INSPECT PANEL */}
                {inspectItem && (
                    <div
                        className="adm-overlay"
                        onMouseDown={() => setInspectItem(null)}
                    >
                        <aside
                            className="adm-inspect-drawer"
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <div className="adm-drawer-head">
                                <div>
                                    <span className="adm-eyebrow">
                                        {inspectItem.kind === 'physical'
                                            ? 'Fizik SKU Inspektori'
                                            : inspectItem.kind === 'digital'
                                              ? 'Raqamli Aktiv Inspektori'
                                              : 'Xizmat & Kalendar Inspektori'}
                                    </span>
                                    <h3>{inspectItem.title}</h3>
                                </div>
                                <button
                                    type="button"
                                    className="adm-icon-close"
                                    onClick={() => setInspectItem(null)}
                                >
                                    <DashIcon name="close" size={17} />
                                </button>
                            </div>

                            <div className="adm-drawer-body">
                                <div className="adm-inspect-hero">
                                    {inspectItem.image && (
                                        <img
                                            src={inspectItem.image}
                                            alt={inspectItem.title}
                                        />
                                    )}
                                    <div>
                                        <code className="adm-sku">
                                            {inspectItem.sku}
                                        </code>
                                        <strong>
                                            {formatUzs(inspectItem.price)}
                                        </strong>
                                        <span>
                                            Holati: <b>{inspectItem.status}</b>
                                        </span>
                                    </div>
                                </div>

                                {inspectItem.kind === 'physical' && (
                                    <div className="adm-inspect-block">
                                        <h4>Ombor va Logistika boshqaruvi</h4>
                                        <div className="adm-kv-list">
                                            <div>
                                                <span>Sotuvchi brend</span>
                                                <b>{inspectItem.vendor}</b>
                                            </div>
                                            <div>
                                                <span>Ombor manzili</span>
                                                <b>{inspectItem.warehouse}</b>
                                            </div>
                                            <div>
                                                <span>Joriy qoldiq</span>
                                                <b>
                                                    {inspectItem.stock} /{' '}
                                                    {inspectItem.maxStock} dona
                                                </b>
                                            </div>
                                            <div>
                                                <span>Kuryer holati</span>
                                                <b>
                                                    {inspectItem.courierStatus}
                                                </b>
                                            </div>
                                        </div>
                                        <div className="adm-drawer-btn-row">
                                            <button
                                                type="button"
                                                className="adm-secondary-btn"
                                                onClick={() =>
                                                    adjustPhysicalStock(
                                                        inspectItem.id,
                                                        10,
                                                    )
                                                }
                                            >
                                                +10 ta kirim qilish
                                            </button>
                                            <button
                                                type="button"
                                                className="adm-primary-btn"
                                                onClick={() =>
                                                    deleteCatalogItem(
                                                        inspectItem,
                                                    )
                                                }
                                            >
                                                O‘chirish
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {inspectItem.kind === 'digital' && (
                                    <div className="adm-inspect-block">
                                        <h4>Cloud Storage & API Litsenziya</h4>
                                        <div className="adm-kv-list">
                                            <div>
                                                <span>Muallif</span>
                                                <b>{inspectItem.vendor}</b>
                                            </div>
                                            <div>
                                                <span>Format va hajm</span>
                                                <b>
                                                    {inspectItem.format} (
                                                    {inspectItem.fileSize})
                                                </b>
                                            </div>
                                            <div>
                                                <span>Cloud manzili</span>
                                                <code>
                                                    {inspectItem.cloudBucket}
                                                </code>
                                            </div>
                                            <div>
                                                <span>Maxfiy API Kalit</span>
                                                <code>
                                                    {inspectItem.apiKey}
                                                </code>
                                            </div>
                                            <div>
                                                <span>Jami yuklamalar</span>
                                                <b>
                                                    {inspectItem.downloads} ta
                                                </b>
                                            </div>
                                        </div>
                                        <div className="adm-drawer-btn-row">
                                            <button
                                                type="button"
                                                className="adm-secondary-btn"
                                                onClick={() =>
                                                    regenerateApiKey(
                                                        inspectItem.id,
                                                    )
                                                }
                                            >
                                                <DashIcon
                                                    name="key"
                                                    size={14}
                                                />{' '}
                                                API Kalitni yangilash
                                            </button>
                                            <button
                                                type="button"
                                                className="adm-primary-btn"
                                                onClick={() =>
                                                    deleteCatalogItem(
                                                        inspectItem,
                                                    )
                                                }
                                            >
                                                O‘chirish
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {inspectItem.kind === 'service' && (
                                    <div className="adm-inspect-block">
                                        <h4>
                                            Mutaxassis Jadvali va To‘lov
                                            (Payout)
                                        </h4>
                                        <div className="adm-kv-list">
                                            <div>
                                                <span>Mutaxassis</span>
                                                <b>{inspectItem.specialist}</b>
                                            </div>
                                            <div>
                                                <span>Seans formati</span>
                                                <b>{inspectItem.mode}</b>
                                            </div>
                                            <div>
                                                <span>
                                                    Band qilingan slotlar
                                                </span>
                                                <b>
                                                    {inspectItem.bookedSlots} /{' '}
                                                    {inspectItem.totalSlots}
                                                </b>
                                            </div>
                                            <div>
                                                <span>
                                                    Platforma komissiyasi
                                                </span>
                                                <b>
                                                    {inspectItem.commissionRate}
                                                    % (
                                                    {formatUzs(
                                                        inspectItem.price *
                                                            (inspectItem.commissionRate /
                                                                100),
                                                    )}
                                                    )
                                                </b>
                                            </div>
                                            <div>
                                                <span>
                                                    Mutaxassis sof ulushi
                                                </span>
                                                <b>
                                                    {formatUzs(
                                                        inspectItem.price *
                                                            (1 -
                                                                inspectItem.commissionRate /
                                                                    100),
                                                    )}
                                                </b>
                                            </div>
                                            <div>
                                                <span>Seans xonasi</span>
                                                <code>
                                                    {inspectItem.sessionLink}
                                                </code>
                                            </div>
                                        </div>
                                        <div className="adm-drawer-btn-row">
                                            <button
                                                type="button"
                                                className="adm-secondary-btn"
                                                onClick={() =>
                                                    void copySessionLink(
                                                        inspectItem.sessionLink,
                                                    )
                                                }
                                            >
                                                Havolani nusxalash
                                            </button>
                                            <button
                                                type="button"
                                                className="adm-primary-btn"
                                                onClick={() =>
                                                    deleteCatalogItem(
                                                        inspectItem,
                                                    )
                                                }
                                            >
                                                O‘chirish
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {inspectItem.description && (
                                    <div className="adm-inspect-block">
                                        <h4>Tavsif (CKEditor)</h4>
                                        <div
                                            className="adm-rich-preview"
                                            dangerouslySetInnerHTML={{
                                                __html: sanitizeCatalogHtml(
                                                    inspectItem.description,
                                                ),
                                            }}
                                        />
                                    </div>
                                )}

                                {(Boolean(inspectItem.optionGroups?.length) ||
                                    Boolean(
                                        inspectItem.attributes?.length,
                                    )) && (
                                    <div className="adm-inspect-block">
                                        <h4>
                                            O‘lcham / Variant va Xususiyatlar
                                        </h4>
                                        {inspectItem.optionGroups?.map((g) => (
                                            <div
                                                key={g.name}
                                                style={{ marginBottom: '10px' }}
                                            >
                                                <small
                                                    className="adm-cell-sub"
                                                    style={{
                                                        display: 'block',
                                                        marginBottom: '4px',
                                                    }}
                                                >
                                                    {g.name}:
                                                </small>
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        flexWrap: 'wrap',
                                                        gap: '6px',
                                                    }}
                                                >
                                                    {g.values.map((v) => (
                                                        <span
                                                            key={v.label}
                                                            className="adm-pay-pill"
                                                        >
                                                            {v.label}
                                                            {v.priceDelta
                                                                ? ` (+${formatUzs(v.priceDelta)})`
                                                                : ''}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                        {inspectItem.attributes &&
                                            inspectItem.attributes.length >
                                                0 && (
                                                <div className="adm-kv-list">
                                                    {inspectItem.attributes.map(
                                                        (attr) => (
                                                            <div key={attr.key}>
                                                                <span>
                                                                    {attr.key}
                                                                </span>
                                                                <b>
                                                                    {attr.value}
                                                                </b>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            )}
                                    </div>
                                )}
                            </div>
                        </aside>
                    </div>
                )}

                {/* ADD NEW ITEM MODAL */}
                {addModalOpen && (
                    <div
                        className="adm-overlay"
                        onMouseDown={() => setAddModalOpen(false)}
                    >
                        <div
                            className="adm-modal"
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <div className="adm-drawer-head">
                                <div>
                                    <span className="adm-eyebrow">
                                        Yangi pozitsiya
                                    </span>
                                    <h3>Katalogga Qo‘shish</h3>
                                </div>
                                <button
                                    type="button"
                                    className="adm-icon-close"
                                    onClick={() => setAddModalOpen(false)}
                                >
                                    <DashIcon name="close" size={17} />
                                </button>
                            </div>

                            <form
                                onSubmit={handleCreateItem}
                                className="adm-form"
                            >
                                <div className="adm-pillar-selector">
                                    {(
                                        [
                                            {
                                                id: 'physical',
                                                label: 'Fizik Mahsulot',
                                            },
                                            {
                                                id: 'digital',
                                                label: 'Raqamli Fayl / Kurs',
                                            },
                                            {
                                                id: 'service',
                                                label: 'Ekspert Xizmati',
                                            },
                                        ] as const
                                    ).map((t) => (
                                        <button
                                            key={t.id}
                                            type="button"
                                            className={
                                                newKind === t.id ? 'active' : ''
                                            }
                                            onClick={() => setNewKind(t.id)}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="adm-form-row">
                                    <label>
                                        Nomi *
                                        <input
                                            required
                                            value={newTitle}
                                            onChange={(e) =>
                                                setNewTitle(e.target.value)
                                            }
                                            placeholder="Mahsulot yoki xizmat nomi"
                                        />
                                    </label>

                                    <label>
                                        {newKind === 'service'
                                            ? 'Mutaxassis va Markaz nomi *'
                                            : 'Brend / Sotuvchi nomi *'}
                                        <input
                                            required
                                            value={newVendor}
                                            onChange={(e) =>
                                                setNewVendor(e.target.value)
                                            }
                                            placeholder="Brend yoki mutaxassis"
                                        />
                                    </label>
                                </div>

                                <div className="adm-form-row">
                                    <label>
                                        Narxi (so‘m) *
                                        <input
                                            type="number"
                                            min="0"
                                            required
                                            value={newPrice}
                                            onChange={(e) =>
                                                setNewPrice(e.target.value)
                                            }
                                            placeholder="0"
                                        />
                                    </label>
                                    <label>
                                        SKU Kodi
                                        <input
                                            value={newSku}
                                            onChange={(e) =>
                                                setNewSku(e.target.value)
                                            }
                                            placeholder="SKU"
                                        />
                                    </label>
                                </div>

                                {newKind === 'physical' && (
                                    <div className="adm-form-row">
                                        <label>
                                            Ombor qoldig‘i (dona)
                                            <input
                                                type="number"
                                                min="0"
                                                value={newStock}
                                                onChange={(e) =>
                                                    setNewStock(e.target.value)
                                                }
                                                placeholder="0"
                                            />
                                        </label>
                                        <label>
                                            Ombor manzili
                                            <select
                                                value={
                                                    newWarehouse ||
                                                    detectedLocation
                                                }
                                                onChange={(e) =>
                                                    setNewWarehouse(
                                                        e.target.value,
                                                    )
                                                }
                                                style={{
                                                    height: '38px',
                                                    padding: '0 11px',
                                                    border: '1px solid #D0D5DD',
                                                    borderRadius: '8px',
                                                    fontSize: '13.5px',
                                                    background: '#FFFFFF',
                                                    outline: 0,
                                                }}
                                            >
                                                {packageLocations.map((loc) => (
                                                    <option
                                                        key={loc}
                                                        value={loc}
                                                    >
                                                        {loc}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                    </div>
                                )}

                                {newKind === 'digital' && (
                                    <div className="adm-form-row">
                                        <label>
                                            Fayl hajmi
                                            <input
                                                value={newFileSize}
                                                onChange={(e) =>
                                                    setNewFileSize(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="MB / GB"
                                            />
                                        </label>
                                        <label>
                                            Cloud / Fayl manzili
                                            <input
                                                value={newCloudBucket}
                                                onChange={(e) =>
                                                    setNewCloudBucket(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="URL yoki path"
                                            />
                                        </label>
                                    </div>
                                )}

                                {newKind === 'service' && (
                                    <div className="adm-form-row">
                                        <label>
                                            Davomiyligi
                                            <input
                                                value={newDuration}
                                                onChange={(e) =>
                                                    setNewDuration(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="60 daqiqa"
                                            />
                                        </label>
                                        <label>
                                            Jami slotlar soni
                                            <input
                                                type="number"
                                                min="1"
                                                value={newTotalSlots}
                                                onChange={(e) =>
                                                    setNewTotalSlots(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="10"
                                            />
                                        </label>
                                    </div>
                                )}

                                <label>
                                    Rasm URL (ixtiyoriy)
                                    <input
                                        value={newImage}
                                        onChange={(e) =>
                                            setNewImage(e.target.value)
                                        }
                                        placeholder="https://..."
                                    />
                                </label>

                                <div className="adm-ext-section">
                                    <div className="adm-ext-head">
                                        <span>
                                            Tavsif va batafsil ma’lumot
                                            (CKEditor)
                                        </span>
                                    </div>
                                    <CatalogDescriptionField
                                        value={newDescription}
                                        onChange={setNewDescription}
                                    />
                                </div>

                                <div className="adm-ext-section">
                                    <div className="adm-ext-head">
                                        <span>
                                            O‘lcham / Hajm / Variantlar
                                            (ixtiyoriy)
                                        </span>
                                    </div>
                                    <div className="adm-form-row">
                                        <label>
                                            Variant turi
                                            <input
                                                value={newOptionName}
                                                onChange={(e) =>
                                                    setNewOptionName(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="O‘lchami, Hajmi, Tarif..."
                                            />
                                        </label>
                                        <label>
                                            Qiymatlar (vergul bilan)
                                            <input
                                                value={newOptionValuesRaw}
                                                onChange={(e) =>
                                                    setNewOptionValuesRaw(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="S:0, M:25000, L:50000 yoki 30 ml, 50 ml"
                                            />
                                        </label>
                                    </div>
                                </div>

                                <div className="adm-ext-section">
                                    <div className="adm-ext-head">
                                        <span>
                                            O‘ziga xos sifat va xususiyatlar
                                            (Key-Value)
                                        </span>
                                        <button
                                            type="button"
                                            className="adm-ext-add-btn"
                                            onClick={() =>
                                                setNewAttributes((prev) => [
                                                    ...prev,
                                                    { key: '', value: '' },
                                                ])
                                            }
                                        >
                                            + Xususiyat qo‘shish
                                        </button>
                                    </div>
                                    <div className="adm-ext-attr-list">
                                        {newAttributes.map((attr, idx) => (
                                            <div
                                                className="adm-ext-attr-row"
                                                key={idx}
                                            >
                                                <input
                                                    value={attr.key}
                                                    onChange={(e) =>
                                                        setNewAttributes(
                                                            (prev) =>
                                                                prev.map(
                                                                    (row, i) =>
                                                                        i ===
                                                                        idx
                                                                            ? {
                                                                                  ...row,
                                                                                  key: e
                                                                                      .target
                                                                                      .value,
                                                                              }
                                                                            : row,
                                                                ),
                                                        )
                                                    }
                                                    placeholder="Sifat nomi (masalan: Material, Tarkibi)"
                                                />
                                                <input
                                                    value={attr.value}
                                                    onChange={(e) =>
                                                        setNewAttributes(
                                                            (prev) =>
                                                                prev.map(
                                                                    (row, i) =>
                                                                        i ===
                                                                        idx
                                                                            ? {
                                                                                  ...row,
                                                                                  value: e
                                                                                      .target
                                                                                      .value,
                                                                              }
                                                                            : row,
                                                                ),
                                                        )
                                                    }
                                                    placeholder="Qiymati (masalan: 100% Organik paxta)"
                                                />
                                                {newAttributes.length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="adm-ext-del-btn"
                                                        onClick={() =>
                                                            setNewAttributes(
                                                                (prev) =>
                                                                    prev.filter(
                                                                        (
                                                                            _,
                                                                            i,
                                                                        ) =>
                                                                            i !==
                                                                            idx,
                                                                    ),
                                                            )
                                                        }
                                                        title="O‘chirish"
                                                    >
                                                        <DashIcon
                                                            name="close"
                                                            size={13}
                                                        />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="adm-drawer-btn-row">
                                    <button
                                        type="button"
                                        className="adm-secondary-btn"
                                        onClick={() => setAddModalOpen(false)}
                                    >
                                        Bekor qilish
                                    </button>
                                    <button
                                        type="submit"
                                        className="adm-primary-btn"
                                    >
                                        <DashIcon name="check" size={15} />{' '}
                                        Katalogga saqlash
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {toastMsg && (
                    <div className="adm-toast">
                        <DashIcon name="check" size={15} />
                        <span>{toastMsg}</span>
                    </div>
                )}
            </div>
        </>
    );
}
