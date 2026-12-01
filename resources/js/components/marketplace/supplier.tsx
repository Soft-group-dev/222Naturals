import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Empty, Feedback, Pagination, Status } from '@/components/admin/shared';
import {
    marketplaceApi,
    marketplaceMoney,
    useMarketplaceAction,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';

export type Vendor = {
    id: number;
    company_name: string;
    kyb_status: string;
    license_number?: string | null;
    factory_address?: string | null;
    kyb_note?: string | null;
};
type Tier = {
    id?: number;
    min_qty: number;
    max_qty: number | null;
    unit_price: string;
};
type Variant = {
    id: number;
    sku_code: string;
    base_price: string;
    currency: string;
    stock: number;
    tiered_pricings?: Tier[];
};
type Product = {
    id: number;
    title: string;
    kind: 'physical' | 'digital' | 'service';
    category: string;
    description: string | null;
    moderation_status: string;
    moderation_note: string | null;
    skus: Variant[];
};
type Action = ReturnType<typeof useMarketplaceAction>;

export function SupplierProfile({ vendor }: { vendor: Vendor | null }) {
    const action = useMarketplaceAction();
    const balances = useMarketplaceData<{ balances: Record<string, string> }>(
        vendor ? `/api/marketplace/vendors/${vendor.id}/balances` : '',
    );

    return (
        <>
            <Feedback notice={action.notice} />
            {!vendor ? (
                <form
                    className="ma-card ma-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const fields = new FormData(event.currentTarget);
                        void action.run(async () => {
                            await marketplaceApi('/api/marketplace/vendors', {
                                method: 'POST',
                                body: {
                                    company_name: fields.get('company_name'),
                                },
                            });
                            router.reload({ only: ['vendor'] });
                        });
                    }}
                >
                    <h2>Sotuvchi profilini ochish</h2>
                    <label>
                        Kompaniya nomi
                        <input name="company_name" maxLength={255} required />
                    </label>
                    <button className="ma-button" disabled={action.busy}>
                        Profilni yaratish
                    </button>
                </form>
            ) : (
                <div className="panel-split">
                    <form
                        className="ma-card ma-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const body = new FormData(event.currentTarget);
                            void action.run(async () => {
                                await marketplaceApi(
                                    `/api/marketplace/vendors/${vendor.id}/kyb`,
                                    { method: 'POST', body },
                                );
                                router.reload({
                                    only: ['vendor', 'sidebarNavigation'],
                                });
                            }, 'Hujjatlar ko‘rib chiqish uchun yuborildi.');
                        }}
                    >
                        <div className="ma-item-heading">
                            <h2>{vendor.company_name}</h2>
                            <Status value={vendor.kyb_status} />
                        </div>
                        {vendor.kyb_note && (
                            <p className="ma-copy">{vendor.kyb_note}</p>
                        )}
                        <label>
                            Litsenziya raqami
                            <input
                                name="license_number"
                                required
                                maxLength={255}
                                defaultValue={vendor.license_number ?? ''}
                            />
                        </label>
                        <label>
                            Zavod manzili
                            <input
                                name="factory_address"
                                required
                                maxLength={2000}
                                defaultValue={vendor.factory_address ?? ''}
                            />
                        </label>
                        <label>
                            KYB hujjatlari
                            <input
                                name="files[]"
                                type="file"
                                multiple
                                required
                                accept="application/pdf,image/png,image/jpeg,image/webp"
                            />
                        </label>
                        <button className="ma-button" disabled={action.busy}>
                            Hujjatlarni yuborish
                        </button>
                    </form>
                    <section className="ma-card panel-balance">
                        <h2>Ichki balans</h2>
                        <Feedback {...balances} />
                        {balances.data &&
                            (Object.keys(balances.data.balances).length ? (
                                <ul className="ma-ranks">
                                    {Object.entries(balances.data.balances).map(
                                        ([currency, amount]) => (
                                            <li key={currency}>
                                                <span>{currency}</span>
                                                <strong>
                                                    {marketplaceMoney(
                                                        amount,
                                                        currency,
                                                    )}
                                                </strong>
                                            </li>
                                        ),
                                    )}
                                </ul>
                            ) : (
                                <p className="ma-muted">
                                    Hisob-kitoblar hali yo‘q.
                                </p>
                            ))}
                    </section>
                </div>
            )}
        </>
    );
}

function productFields(product?: Product) {
    return (
        <>
            <label>
                Mahsulot nomi
                <input
                    name="title"
                    required
                    maxLength={255}
                    defaultValue={product?.title}
                />
            </label>
            <label>
                Mahsulot turi
                <select name="kind" defaultValue={product?.kind ?? 'physical'}>
                    <option value="physical">Jismoniy mahsulot</option>
                    <option value="digital">Raqamli mahsulot</option>
                    <option value="service">Xizmat</option>
                </select>
            </label>
            <label>
                Kategoriya kodi
                <input
                    name="category"
                    required
                    maxLength={40}
                    pattern="[a-z0-9_\-]+"
                    defaultValue={product?.category}
                />
            </label>
            <label>
                Tavsif
                <textarea
                    name="description"
                    maxLength={8000}
                    rows={3}
                    defaultValue={product?.description ?? ''}
                />
            </label>
        </>
    );
}

function skuFields(sku?: Variant) {
    return (
        <div className="ma-inline-form">
            {!sku && (
                <label>
                    SKU kodi
                    <input name="sku_code" maxLength={64} required />
                </label>
            )}
            <label>
                Narx
                <input
                    name="base_price"
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    required
                    defaultValue={sku?.base_price}
                />
            </label>
            <label>
                Valyuta
                <input
                    name="currency"
                    required
                    pattern="[A-Z]{3}"
                    defaultValue={sku?.currency ?? 'UZS'}
                />
            </label>
            <label>
                Zaxira
                <input
                    name="stock"
                    type="number"
                    min="0"
                    required
                    defaultValue={sku?.stock}
                />
            </label>
        </div>
    );
}

function TierPricing({
    sku,
    action,
    reload,
}: {
    sku: Variant;
    action: Action;
    reload: () => void;
}) {
    const [tiers, setTiers] = useState<Tier[]>(sku.tiered_pricings ?? []);
    function update(index: number, values: Partial<Tier>) {
        setTiers(
            tiers.map((tier, item) =>
                item === index ? { ...tier, ...values } : tier,
            ),
        );
    }

    return (
        <form
            className="ma-form"
            onSubmit={(event) => {
                event.preventDefault();
                void action.run(async () => {
                    await marketplaceApi(
                        `/api/marketplace/skus/${sku.id}/tiers`,
                        { method: 'PUT', body: { tiers } },
                    );
                    reload();
                });
            }}
        >
            {tiers.map((tier, index) => (
                <div key={index} className="ma-inline-form">
                    <label>
                        Min. miqdor
                        <input
                            type="number"
                            required
                            min="1"
                            value={tier.min_qty || ''}
                            onChange={(event) =>
                                update(index, {
                                    min_qty: Number(event.target.value),
                                })
                            }
                        />
                    </label>
                    <label>
                        Maks. miqdor
                        <input
                            type="number"
                            min={tier.min_qty || 1}
                            value={tier.max_qty ?? ''}
                            onChange={(event) =>
                                update(index, {
                                    max_qty: event.target.value
                                        ? Number(event.target.value)
                                        : null,
                                })
                            }
                        />
                    </label>
                    <label>
                        Birlik narxi
                        <input
                            type="number"
                            required
                            min="0.0001"
                            step="0.0001"
                            value={tier.unit_price}
                            onChange={(event) =>
                                update(index, {
                                    unit_price: event.target.value,
                                })
                            }
                        />
                    </label>
                    <button
                        type="button"
                        className="ma-button ma-danger"
                        onClick={() =>
                            setTiers(tiers.filter((_, row) => row !== index))
                        }
                    >
                        Olib tashlash
                    </button>
                </div>
            ))}
            <div className="ma-actions">
                <button
                    type="button"
                    className="ma-button ma-quiet"
                    onClick={() =>
                        setTiers([
                            ...tiers,
                            { min_qty: 1, max_qty: null, unit_price: '' },
                        ])
                    }
                >
                    Pog‘ona qo‘shish
                </button>
                <button className="ma-button" disabled={action.busy}>
                    Narxlarni saqlash
                </button>
            </div>
        </form>
    );
}

export function SupplierProducts({
    vendorId,
    canEditSkus,
    canEditTiers,
}: {
    vendorId: number;
    canEditSkus: boolean;
    canEditTiers: boolean;
}) {
    const [page, setPage] = useState(1);
    const state = useMarketplaceData<Page<Product>>(
        `/api/marketplace/vendors/${vendorId}/products?page=${page}`,
    );
    const action = useMarketplaceAction();
    function save(
        url: string,
        method: 'POST' | 'PUT',
        element: HTMLFormElement,
        reset = false,
    ) {
        const body = Object.fromEntries(new FormData(element));
        void action.run(async () => {
            await marketplaceApi(url, { method, body });
            if (reset) element.reset();
            state.reload();
        });
    }

    return (
        <>
            {canEditSkus && (
                <details className="ma-card ma-details panel-create">
                    <summary>Mahsulot yuborish</summary>
                    <form
                        className="ma-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            save(
                                `/api/marketplace/vendors/${vendorId}/products`,
                                'POST',
                                event.currentTarget,
                                true,
                            );
                        }}
                    >
                        {productFields()}
                        {skuFields()}
                        <button className="ma-button" disabled={action.busy}>
                            Moderatsiyaga yuborish
                        </button>
                    </form>
                </details>
            )}
            <Feedback {...state} notice={action.notice} />
            {state.data?.data.length === 0 && (
                <Empty>Sotuvchi katalogi bo‘sh.</Empty>
            )}
            <div className="ma-stack">
                {state.data?.data.map((product) => (
                    <article
                        className="ma-card panel-inventory-item"
                        key={product.id}
                    >
                        <div className="ma-item-heading">
                            <h2>{product.title}</h2>
                            <Status value={product.moderation_status} />
                        </div>
                        {product.moderation_note && (
                            <p className="ma-copy">{product.moderation_note}</p>
                        )}
                        <details className="ma-details">
                            <summary>Mahsulotni tahrirlash</summary>
                            <form
                                className="ma-form"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    save(
                                        `/api/marketplace/products/${product.id}`,
                                        'PUT',
                                        event.currentTarget,
                                    );
                                }}
                            >
                                {productFields(product)}
                                <button
                                    className="ma-button"
                                    disabled={action.busy}
                                >
                                    Moderatsiyaga qayta yuborish
                                </button>
                            </form>
                        </details>
                        {canEditSkus && (
                            <details className="ma-details">
                                <summary>SKU qo‘shish</summary>
                                <form
                                    className="ma-form"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        save(
                                            `/api/marketplace/products/${product.id}/skus`,
                                            'POST',
                                            event.currentTarget,
                                            true,
                                        );
                                    }}
                                >
                                    {skuFields()}
                                    <button
                                        className="ma-button"
                                        disabled={action.busy}
                                    >
                                        SKU saqlash
                                    </button>
                                </form>
                            </details>
                        )}
                        {product.skus.map((sku) => (
                            <details className="ma-details" key={sku.id}>
                                <summary>
                                    {sku.sku_code} ·{' '}
                                    {marketplaceMoney(
                                        sku.base_price,
                                        sku.currency,
                                    )}{' '}
                                    · {sku.stock} dona
                                </summary>
                                {canEditSkus && (
                                    <form
                                        className="ma-form"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            save(
                                                `/api/marketplace/skus/${sku.id}`,
                                                'PUT',
                                                event.currentTarget,
                                            );
                                        }}
                                    >
                                        {skuFields(sku)}
                                        <button
                                            className="ma-button"
                                            disabled={action.busy}
                                        >
                                            SKU yangilash
                                        </button>
                                    </form>
                                )}
                                {canEditTiers && (
                                    <>
                                        <h3 className="ma-copy">
                                            <strong>Ulgurji narxlar</strong>
                                        </h3>
                                        <TierPricing
                                            sku={sku}
                                            action={action}
                                            reload={state.reload}
                                        />
                                    </>
                                )}
                            </details>
                        ))}
                    </article>
                ))}
            </div>
            {state.data && <Pagination data={state.data} change={setPage} />}
        </>
    );
}
