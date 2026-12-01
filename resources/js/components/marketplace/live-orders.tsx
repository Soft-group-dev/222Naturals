import { Link } from '@inertiajs/react';
import { Package } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    Feedback,
    Pagination,
    RecordWorkspace,
    Status,
} from '@/components/admin/shared';
import {
    marketplaceApi,
    marketplaceMoney,
    marketplaceStatuses,
    useMarketplaceAction,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';
import { addMarketplaceCartItem } from '@/lib/marketplace-cart';
import ProductReviews from './product-reviews';
import type { CatalogFilters } from './product-reviews';

type Sku = {
    id: number;
    sku_code: string;
    base_price: string;
    currency: string;
    stock: number;
    image: string | null;
};
export type CatalogProduct = {
    id: number;
    title: string;
    kind: 'physical' | 'digital' | 'service';
    category: string;
    description: string | null;
    image: string | null;
    vendor_profile: { company_name: string };
    skus: Sku[];
};
type Order = {
    id: number;
    item_title: string;
    order_code: string;
    total_amount: string;
    currency: string;
    status: string;
    is_sample: boolean;
    phone: string;
    fulfillment: string | null;
    customer: string;
    vendor?: { company_name: string };
    marketplace_checkout?: { reference: string } | null;
};
type Price = { subtotal: string; unit_price: string; currency: string };

function Purchase({
    product,
    canBuy,
    canSample,
}: {
    product: CatalogProduct;
    canBuy: boolean;
    canSample: boolean;
}) {
    const [skuId, setSkuId] = useState(product.skus[0]?.id);
    const [quantity, setQuantity] = useState(1);
    const [sample, setSample] = useState(!canBuy && canSample);
    const [checkedPrice, setCheckedPrice] = useState<{
        key: string;
        quote: Price;
    }>();
    const [lastOrder, setLastOrder] = useState<string>();
    const requests = useRef(new Map<string, string>());
    const action = useMarketplaceAction();
    const sku = product.skus.find((item) => item.id === skuId);
    if (!sku) return null;
    const key = `${sku.id}:${quantity}:${sample}`;
    const currentPrice =
        checkedPrice?.key === key ? checkedPrice.quote : undefined;

    return (
        <div className="ma-form">
            <div className="ma-inline-form">
                <label>
                    Variant
                    <select
                        value={sku.id}
                        onChange={(event) => {
                            setSkuId(Number(event.target.value));
                            setQuantity(1);
                        }}
                    >
                        {product.skus.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.sku_code}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Miqdor
                    <input
                        type="number"
                        min="1"
                        max={sample ? 1 : sku.stock}
                        value={quantity}
                        disabled={sample}
                        onChange={(event) =>
                            setQuantity(Number(event.target.value))
                        }
                    />
                </label>
                {canBuy && canSample && (
                    <label className="ma-check">
                        <input
                            type="checkbox"
                            checked={sample}
                            onChange={(event) => {
                                setSample(event.target.checked);
                                setQuantity(1);
                            }}
                        />
                        Namuna
                    </label>
                )}
            </div>
            {canBuy && !sample && (
                <button
                    type="button"
                    className="ma-button ma-quiet"
                    disabled={
                        action.busy ||
                        !Number.isInteger(quantity) ||
                        quantity < 1 ||
                        quantity > sku.stock
                    }
                    onClick={() => {
                        void action.run(async () => {
                            addMarketplaceCartItem({
                                uid: 'marketplace-sku-' + sku.id,
                                item: {
                                    id: product.id,
                                    kind: product.kind,
                                    category: 'all',
                                    title: product.title,
                                    maker: product.vendor_profile.company_name,
                                    price: Number(sku.base_price),
                                    image: sku.image ?? product.image ?? '',
                                    tag: sku.sku_code,
                                    rating: '',
                                    desc: product.description ?? '',
                                    specs: [],
                                },
                                sku: {
                                    id: sku.id,
                                    currency: sku.currency,
                                    stock: sku.stock,
                                },
                                qty: quantity,
                                selected: true,
                                selectedOptions: { Variant: sku.sku_code },
                            });
                            location.assign('/cart');
                        });
                    }}
                >
                    Savatga qo‘shish
                </button>
            )}
            <form
                className="ma-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    const fields = new FormData(event.currentTarget);
                    void action.run(
                        async () => {
                            if (!currentPrice) {
                                const quote = sample
                                    ? {
                                          subtotal: sku.base_price,
                                          unit_price: sku.base_price,
                                          currency: sku.currency,
                                      }
                                    : await marketplaceApi<Price>(
                                          `/api/marketplace/skus/${sku.id}/price?quantity=${quantity}`,
                                      );
                                setCheckedPrice({ key, quote });
                                return;
                            }

                            const requestKey =
                                requests.current.get(key) ??
                                crypto.randomUUID();
                            requests.current.set(key, requestKey);
                            const order = await marketplaceApi<Order>(
                                `/api/marketplace/skus/${sku.id}/orders`,
                                {
                                    method: 'POST',
                                    body: {
                                        quantity,
                                        sample,
                                        request_key: requestKey,
                                        shipping_address:
                                            fields.get('shipping_address'),
                                        phone: fields.get('phone'),
                                        expected_subtotal:
                                            currentPrice.subtotal,
                                        expected_currency:
                                            currentPrice.currency,
                                    },
                                },
                            );
                            requests.current.delete(key);
                            setCheckedPrice(undefined);
                            const code = order.order_code;
                            if (code) setLastOrder(code);
                        },
                        currentPrice
                            ? 'Buyurtma saqlandi. To‘lov tasdiqlanishi kutilmoqda.'
                            : 'Narx hisoblandi.',
                    );
                }}
            >
                {currentPrice && (
                    <>
                        <strong>
                            {marketplaceMoney(
                                currentPrice.subtotal,
                                currentPrice.currency,
                            )}
                        </strong>
                        <button
                            type="button"
                            className="ma-button ma-quiet"
                            onClick={() => setCheckedPrice(undefined)}
                        >
                            Narxni yangilash
                        </button>
                        <label>
                            Telefon
                            <input
                                name="phone"
                                type="tel"
                                required
                                maxLength={64}
                            />
                        </label>
                        <label>
                            Yetkazish manzili
                            <input
                                name="shipping_address"
                                required
                                maxLength={255}
                            />
                        </label>
                    </>
                )}
                <button
                    className="ma-button"
                    disabled={
                        action.busy ||
                        !Number.isInteger(quantity) ||
                        quantity < 1 ||
                        quantity > sku.stock
                    }
                >
                    {currentPrice ? 'Buyurtma yaratish' : 'Narxni hisoblash'}
                </button>
            </form>
            <Feedback notice={action.notice} />
            {lastOrder && (
                <p className="ma-muted">Buyurtma raqami {lastOrder}</p>
            )}
        </div>
    );
}

function CatalogProductReviews({
    id,
    account,
    returning,
    filters,
}: {
    id: number;
    account: boolean;
    returning: boolean;
    filters: CatalogFilters;
}) {
    const [open, setOpen] = useState(returning);
    const details = useRef<HTMLDetailsElement>(null);

    useEffect(() => {
        if (returning) {
            details.current?.scrollIntoView({ block: 'start' });
        }
    }, [returning]);

    return (
        <details
            ref={details}
            open={open}
            className="catalog-product-reviews"
            onToggle={(event) => setOpen(event.currentTarget.open)}
        >
            <summary>Baholar va izohlar</summary>
            {open && (
                <ProductReviews
                    product={`catalog-${id}`}
                    account={account}
                    heading={false}
                    catalogFilters={filters}
                />
            )}
        </details>
    );
}

export function CatalogProductCard({
    product,
    account,
    canBuy,
    canSample,
    returning,
    filters,
}: {
    product: CatalogProduct;
    account: boolean;
    canBuy: boolean;
    canSample: boolean;
    returning: boolean;
    filters: CatalogFilters;
}) {
    return (
        <article className="ma-card panel-product">
            <div className="panel-product-cover">
                {product.image && (
                    <img
                        key={product.image}
                        src={product.image}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(event) => {
                            event.currentTarget.hidden = true;
                        }}
                    />
                )}
                <Package size={32} strokeWidth={1.3} aria-hidden="true" />
                <span>{product.category}</span>
            </div>
            <div className="panel-product-body">
                <h2>{product.title}</h2>
                <p className="ma-muted">
                    {product.vendor_profile.company_name}
                </p>
                {product.description && (
                    <p className="ma-copy">{product.description}</p>
                )}
                {product.skus[0] && (
                    <p className="ma-copy">
                        <strong>
                            {marketplaceMoney(
                                product.skus[0].base_price,
                                product.skus[0].currency,
                            )}
                        </strong>
                    </p>
                )}
                {canBuy || canSample ? (
                    <Purchase
                        product={product}
                        canBuy={canBuy}
                        canSample={canSample}
                    />
                ) : (
                    !account && (
                        <Link href="/login" className="ma-button ma-quiet">
                            Kirish
                        </Link>
                    )
                )}
                <CatalogProductReviews
                    id={product.id}
                    account={account}
                    returning={returning}
                    filters={filters}
                />
            </div>
        </article>
    );
}

const shipment = {
    escrow_held: ['in_production', 'shipped'],
    in_production: ['shipped'],
    shipped: ['delivered'],
};

export function LiveOrders({
    vendorId,
    canManageVendor = false,
}: {
    vendorId?: number;
    canManageVendor?: boolean;
}) {
    const [page, setPage] = useState(1);
    const state = useMarketplaceData<Page<Order>>(
        `/api/marketplace/${vendorId ? `vendors/${vendorId}/orders` : 'orders'}?page=${page}`,
    );
    const action = useMarketplaceAction();

    return (
        <>
            <Feedback {...state} notice={action.notice} />
            <RecordWorkspace
                data={state.data}
                empty="Buyurtmalar yo‘q."
                identify={(order) => ({
                    title: order.item_title,
                    description: order.order_code,
                    badge: <Status value={order.status} />,
                })}
            >
                {(order) => {
                    const next =
                        shipment[order.status as keyof typeof shipment] ?? [];
                    return (
                        <article className="ma-card" key={order.id}>
                            <div className="ma-item-heading">
                                <div>
                                    <h2>
                                        {order.item_title}
                                        {order.is_sample ? ' · Namuna' : ''}
                                    </h2>
                                    <p className="ma-muted">
                                        {order.order_code}
                                    </p>
                                </div>
                                <Status value={order.status} />
                            </div>
                            <p className="ma-copy">
                                <strong>
                                    {marketplaceMoney(
                                        order.total_amount,
                                        order.currency,
                                    )}
                                </strong>
                            </p>
                            {vendorId && (order.phone || order.fulfillment) && (
                                <p className="ma-copy">
                                    {[
                                        order.customer,
                                        order.phone,
                                        order.fulfillment,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            )}
                            {order.status === 'pending' && (
                                <p className="ma-muted">
                                    To‘lov tasdiqlanishi kutilmoqda.
                                </p>
                            )}
                            {!vendorId && order.marketplace_checkout && (
                                <a
                                    className="ma-button ma-quiet"
                                    href={
                                        '/checkout?receipt=' +
                                        encodeURIComponent(
                                            order.marketplace_checkout
                                                .reference,
                                        )
                                    }
                                >
                                    To‘lov tafsilotlari
                                </a>
                            )}
                            {vendorId && canManageVendor && next.length > 0 && (
                                <div className="ma-actions">
                                    {next.map((status) => (
                                        <button
                                            key={status}
                                            className="ma-button ma-quiet"
                                            disabled={action.busy}
                                            onClick={() =>
                                                void action.run(async () => {
                                                    await marketplaceApi(
                                                        `/api/marketplace/orders/${order.id}/fulfillment`,
                                                        {
                                                            method: 'PUT',
                                                            body: { status },
                                                        },
                                                    );
                                                    state.reload();
                                                })
                                            }
                                        >
                                            {marketplaceStatuses[status]}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {!vendorId && order.status === 'delivered' && (
                                <button
                                    className="ma-button"
                                    disabled={action.busy}
                                    onClick={() =>
                                        void action.run(async () => {
                                            await marketplaceApi(
                                                `/api/marketplace/orders/${order.id}/release`,
                                                { method: 'PUT' },
                                            );
                                            state.reload();
                                        })
                                    }
                                >
                                    Qabul qildim
                                </button>
                            )}
                            {(!vendorId || canManageVendor) &&
                                [
                                    'escrow_held',
                                    'in_production',
                                    'shipped',
                                    'delivered',
                                ].includes(order.status) && (
                                    <details className="ma-details">
                                        <summary>Nizo ochish</summary>
                                        <form
                                            className="ma-form"
                                            onSubmit={(event) => {
                                                event.preventDefault();
                                                const body = new FormData(
                                                    event.currentTarget,
                                                );
                                                if (
                                                    !body
                                                        .getAll('files[]')
                                                        .some(
                                                            (file) =>
                                                                file instanceof
                                                                    File &&
                                                                file.size > 0,
                                                        )
                                                )
                                                    body.delete('files[]');
                                                void action.run(async () => {
                                                    await marketplaceApi(
                                                        `/api/marketplace/orders/${order.id}/disputes`,
                                                        {
                                                            method: 'POST',
                                                            body,
                                                        },
                                                    );
                                                    state.reload();
                                                });
                                            }}
                                        >
                                            <label>
                                                Sabab
                                                <textarea
                                                    name="reason"
                                                    required
                                                    maxLength={2000}
                                                    rows={2}
                                                />
                                            </label>
                                            <label>
                                                Dalillar
                                                <input
                                                    name="files[]"
                                                    type="file"
                                                    multiple
                                                    accept="application/pdf,image/png,image/jpeg,image/webp"
                                                />
                                            </label>
                                            <button
                                                className="ma-button"
                                                disabled={action.busy}
                                            >
                                                Yuborish
                                            </button>
                                        </form>
                                    </details>
                                )}
                        </article>
                    );
                }}
            </RecordWorkspace>
            {state.data && <Pagination data={state.data} change={setPage} />}
        </>
    );
}
