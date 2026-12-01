import { useState } from 'react';
import { AdminInfo } from '@/components/admin/admin-info';
import {
    Documents,
    Feedback,
    Pagination,
    RecordWorkspace,
    Status,
} from '@/components/admin/shared';
import type { DocumentItem } from '@/components/admin/shared';
import {
    marketplaceApi,
    marketplaceMoney,
    marketplaceStatuses,
    useMarketplaceAction,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';
import { paymentMethods } from '@/lib/marketplace-checkout';
import type { PaymentMethod } from '@/lib/marketplace-checkout';

type VendorReview = {
    id: number;
    company_name: string;
    license_number: string | null;
    factory_address: string | null;
    kyb_status: string;
    kyb_note: string | null;
    documents: DocumentItem[];
    user?: { name: string; email: string } | null;
};
type ProductReview = {
    id: number;
    title: string;
    sku: string;
    vendor: string;
    category: string;
    image: string | null;
    description: string | null;
    moderation_status: string;
    moderation_note: string | null;
};
type Dispute = {
    id: number;
    reason: string;
    status: string;
    admin_decision: string | null;
    evidence_note: string | null;
    documents: DocumentItem[];
    outcome: 'refund' | 'release' | null;
    opener?: { name: string } | null;
    order?: {
        order_code: string;
        total_amount: string;
        currency: string;
        vendor?: { company_name: string } | null;
        escrow_transaction?: {
            gateway_ref: string | null;
            refund_ref: string | null;
        } | null;
    } | null;
};
type PendingOrder = {
    id: number;
    order_code: string;
    item_title: string;
    total_amount: string;
    currency: string;
    vendor?: { company_name: string } | null;
    marketplace_checkout?: CheckoutPayment | null;
};

type CheckoutPayment = {
    reference: string;
    payment_method: PaymentMethod;
    payment_url: string | null;
    customer: string;
    email: string;
    phone: string;
    note: string | null;
    orders_count: number;
    total: string;
};

function Filter({
    value,
    set,
    values,
}: {
    value: string;
    set: (value: string) => void;
    values: string[];
}) {
    return (
        <div
            className="ma-filters panel-status-filters"
            role="group"
            aria-label="Holat"
        >
            <span>
                Holat
                <AdminInfo
                    label="Holat filtri"
                    text="Ro‘yxatni tanlangan holat bo‘yicha toraytiradi. Barchasi tugmasi barcha holatlardagi yozuvlarni ko‘rsatadi."
                />
            </span>
            {['all', ...values].map((item) => (
                <button
                    key={item}
                    type="button"
                    aria-pressed={item === value}
                    onClick={() => set(item)}
                >
                    {item === 'all' ? 'Barchasi' : marketplaceStatuses[item]}
                </button>
            ))}
        </div>
    );
}

export function ModerationQueue({ kind }: { kind: 'vendors' | 'products' }) {
    const [status, setStatus] = useState('pending');
    const [page, setPage] = useState(1);
    const state = useMarketplaceData<Page<VendorReview | ProductReview>>(
        `/api/admin/${kind}?status=${status}&page=${page}`,
    );
    const action = useMarketplaceAction();

    return (
        <>
            <Filter
                value={status}
                set={(value) => {
                    setStatus(value);
                    setPage(1);
                }}
                values={['pending', 'approved', 'rejected']}
            />
            <Feedback {...state} notice={action.notice} />
            <RecordWorkspace
                data={state.data}
                empty="Bu holatda ko‘rib chiqiladigan yozuvlar yo‘q."
                help={
                    kind === 'vendors'
                        ? 'Tekshirish uchun sotuvchini tanlang. Tanlangan arizaning ma’lumotlari yonidagi kartada ochiladi.'
                        : 'Tekshirish uchun mahsulotni tanlang. Tanlangan taklifning tafsilotlari yonidagi kartada ochiladi.'
                }
                identify={(item) =>
                    'company_name' in item
                        ? {
                              title: item.company_name,
                              description: item.user?.email,
                              badge: <Status value={item.kyb_status} />,
                          }
                        : {
                              title: item.title,
                              description: item.vendor,
                              badge: <Status value={item.moderation_status} />,
                          }
                }
            >
                {(item) => {
                    const vendor = 'company_name' in item;
                    const itemStatus = vendor
                        ? item.kyb_status
                        : item.moderation_status;
                    const note = vendor ? item.kyb_note : item.moderation_note;

                    return (
                        <article key={item.id} className="ma-card">
                            <div className="ma-item-heading">
                                <div>
                                    <h2>
                                        {vendor
                                            ? item.company_name
                                            : item.title}
                                        <AdminInfo
                                            label={
                                                vendor
                                                    ? 'Sotuvchi arizasi'
                                                    : 'Mahsulot tafsilotlari'
                                            }
                                            text={
                                                vendor
                                                    ? 'Ariza egasi, litsenziya ma’lumotlari va tekshiruv holatini ko‘ring.'
                                                    : 'Mahsulotning sotuvchisi, SKU kodi, toifasi va moderatsiya holatini tekshiring.'
                                            }
                                        />
                                    </h2>
                                    <p className="ma-muted">
                                        {vendor
                                            ? (item.user?.email ??
                                              'Akkaunt biriktirilmagan')
                                            : `${item.vendor} · ${item.sku} · ${item.category}`}
                                    </p>
                                </div>
                                <Status value={itemStatus} />
                            </div>
                            {!vendor && item.image && (
                                <img
                                    className="panel-moderation-image"
                                    src={item.image}
                                    alt={item.title}
                                />
                            )}
                            {vendor ? (
                                <dl className="ma-data">
                                    <div>
                                        <dt>Litsenziya raqami</dt>
                                        <dd>
                                            {item.license_number ??
                                                'Kiritilmagan'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Zavod manzili</dt>
                                        <dd>
                                            {item.factory_address ??
                                                'Kiritilmagan'}
                                        </dd>
                                    </div>
                                </dl>
                            ) : (
                                item.description && (
                                    <p className="ma-copy">
                                        {item.description}
                                    </p>
                                )
                            )}
                            {vendor && (
                                <Documents
                                    files={item.documents}
                                    url={`/api/admin/vendors/${item.id}/documents`}
                                    help="Sotuvchi arizasiga biriktirgan tasdiqlovchi fayllarni ochish uchun hujjat nomini bosing."
                                />
                            )}
                            {note && (
                                <p className="ma-copy">
                                    <strong>Moderator izohi</strong> {note}
                                </p>
                            )}
                            {itemStatus === 'pending' && (
                                <form
                                    className="ma-inline-form"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        const form = new FormData(
                                            event.currentTarget,
                                        );
                                        void action.run(async () => {
                                            await marketplaceApi(
                                                `/api/admin/${kind}/${item.id}/review`,
                                                {
                                                    method: 'PUT',
                                                    body: {
                                                        decision:
                                                            form.get(
                                                                'decision',
                                                            ),
                                                        note: form.get('note'),
                                                    },
                                                },
                                            );
                                            state.reload();
                                        });
                                    }}
                                >
                                    <label>
                                        Qaror
                                        <select name="decision">
                                            <option value="approved">
                                                Tasdiqlash
                                            </option>
                                            <option value="rejected">
                                                Rad etish
                                            </option>
                                        </select>
                                    </label>
                                    <label className="ma-grow">
                                        Izoh{' '}
                                        <input
                                            name="note"
                                            maxLength={5000}
                                            placeholder="Rad etilsa sababni kiriting"
                                        />
                                    </label>
                                    <button
                                        className="ma-button"
                                        disabled={action.busy}
                                    >
                                        Saqlash
                                    </button>
                                    <AdminInfo
                                        label="Moderatsiya qarori"
                                        text="Tasdiqlash yoki rad etishni tanlang. Rad etsangiz, sababni yozing va qarorni saqlang."
                                    />
                                </form>
                            )}
                        </article>
                    );
                }}
            </RecordWorkspace>
            {state.data && (
                <Pagination data={state.data} change={setPage} showHelp />
            )}
        </>
    );
}

function ResolutionForm({
    dispute,
    busy,
    apply,
}: {
    dispute: Dispute;
    busy: boolean;
    apply: (body: object) => void;
}) {
    const [outcome, setOutcome] = useState('release');
    return (
        <form
            className="ma-form"
            onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                apply({
                    outcome,
                    decision: form.get('decision'),
                    refund_ref: form.get('refund_ref'),
                });
            }}
        >
            <label>
                Yakuniy qaror
                <select
                    value={outcome}
                    onChange={(event) => setOutcome(event.target.value)}
                >
                    <option value="release">Sotuvchiga o‘tkazish</option>
                    <option value="refund">Xaridorga qaytarish</option>
                </select>
            </label>
            {outcome === 'refund' && (
                <label>
                    Tasdiqlangan qaytarim raqami
                    <input
                        name="refund_ref"
                        required
                        maxLength={191}
                        placeholder="To‘lov provayderidagi qaytarim raqami"
                    />
                </label>
            )}
            <label>
                Qaror asoslari
                <textarea name="decision" required maxLength={5000} rows={3} />
            </label>
            <div className="admin-control-help">
                <button
                    className="ma-button"
                    type="submit"
                    disabled={busy || !dispute.order}
                >
                    Nizoni yakunlash
                </button>
                <AdminInfo
                    label="Nizoni yakunlash"
                    text="Eskrou mablag‘ini chiqarish yoki qaytarishni tanlang va qaror asosini yozing. Qaytarishda tasdiqlangan tranzaksiya raqamini kiriting."
                />
            </div>
        </form>
    );
}

export function Disputes() {
    const [status, setStatus] = useState('all');
    const [page, setPage] = useState(1);
    const state = useMarketplaceData<Page<Dispute>>(
        `/api/admin/disputes?status=${status}&page=${page}`,
    );
    const action = useMarketplaceAction();

    return (
        <>
            <Filter
                value={status}
                set={(value) => {
                    setStatus(value);
                    setPage(1);
                }}
                values={['open', 'under_review', 'resolved']}
            />
            <Feedback {...state} notice={action.notice} />
            <RecordWorkspace
                data={state.data}
                empty="Bu holatda nizolar yo‘q."
                help="Buyurtma bo‘yicha nizo yozuvini tanlang. Murojaat sababi, dalillar va buyurtma tafsilotlari ochiladi."
                identify={(dispute) => ({
                    title: dispute.order?.order_code ?? `Nizo #${dispute.id}`,
                    description: dispute.order?.vendor?.company_name,
                    badge: <Status value={dispute.status} />,
                })}
            >
                {(dispute) => (
                    <article key={dispute.id} className="ma-card">
                        <div className="ma-item-heading">
                            <div>
                                <h2>
                                    {dispute.order?.order_code ??
                                        `Nizo #${dispute.id}`}
                                    <AdminInfo
                                        label="Nizo tafsilotlari"
                                        text="Nizo holatini, buyurtma tafsilotlarini va taqdim etilgan dalillarni ko‘ring."
                                    />
                                </h2>
                                <p className="ma-muted">
                                    {dispute.order?.vendor?.company_name ??
                                        'Sotuvchi'}
                                    {dispute.order &&
                                        ` · ${marketplaceMoney(dispute.order.total_amount, dispute.order.currency)}`}
                                </p>
                            </div>
                            <Status value={dispute.status} />
                        </div>
                        <p className="ma-copy">
                            <strong>
                                {dispute.opener?.name ?? 'Ariza beruvchi'}
                            </strong>{' '}
                            {dispute.reason}
                        </p>
                        {dispute.evidence_note && (
                            <p className="ma-copy">{dispute.evidence_note}</p>
                        )}
                        <Documents
                            files={dispute.documents}
                            url={`/api/admin/disputes/${dispute.id}/documents`}
                            help="Nizo bo‘yicha taqdim etilgan dalillarni ko‘rish uchun hujjat nomini bosing."
                        />
                        {dispute.order?.escrow_transaction?.gateway_ref && (
                            <p className="ma-muted">
                                To‘lov raqami{' '}
                                {dispute.order.escrow_transaction.gateway_ref}
                            </p>
                        )}
                        {dispute.status === 'resolved' ? (
                            <p className="ma-copy">
                                <strong>
                                    {dispute.outcome === 'refund'
                                        ? 'Xaridorga qaytarilgan'
                                        : 'Sotuvchiga o‘tkazilgan'}
                                </strong>{' '}
                                {dispute.admin_decision}
                            </p>
                        ) : (
                            <div className="ma-stack">
                                {dispute.status === 'open' && (
                                    <button
                                        className="ma-button ma-quiet"
                                        disabled={action.busy}
                                        onClick={() =>
                                            void action.run(async () => {
                                                await marketplaceApi(
                                                    `/api/admin/disputes/${dispute.id}/review`,
                                                    { method: 'PUT' },
                                                );
                                                state.reload();
                                            })
                                        }
                                    >
                                        Ko‘rib chiqishni boshlash
                                    </button>
                                )}
                                <ResolutionForm
                                    dispute={dispute}
                                    busy={action.busy}
                                    apply={(body) =>
                                        void action.run(async () => {
                                            await marketplaceApi(
                                                `/api/admin/disputes/${dispute.id}/resolve`,
                                                { method: 'PUT', body },
                                            );
                                            state.reload();
                                        })
                                    }
                                />
                            </div>
                        )}
                    </article>
                )}
            </RecordWorkspace>
            {state.data && (
                <Pagination data={state.data} change={setPage} showHelp />
            )}
        </>
    );
}

export function Payments() {
    const [page, setPage] = useState(1);
    const state = useMarketplaceData<Page<PendingOrder>>(
        `/api/admin/payments?page=${page}`,
    );
    const action = useMarketplaceAction();

    return (
        <>
            <Feedback {...state} notice={action.notice} />
            <RecordWorkspace
                data={state.data}
                empty="Tasdiq kutilayotgan to‘lovlar yo‘q."
                help="To‘lovni tanlab, buyurtma summasi va tasdiqlash uchun kerakli ma’lumotlarni ko‘ring."
                identify={(order) => ({
                    title: order.item_title,
                    description: order.marketplace_checkout
                        ? paymentMethods[
                              order.marketplace_checkout.payment_method
                          ].title +
                          ' · ' +
                          order.marketplace_checkout.orders_count +
                          ' ta buyurtma'
                        : order.order_code,
                    badge: marketplaceMoney(
                        order.marketplace_checkout?.total ?? order.total_amount,
                        order.currency,
                    ),
                })}
            >
                {(order) =>
                    order.marketplace_checkout ? (
                        <CheckoutPaymentForm
                            key={order.marketplace_checkout.reference}
                            checkout={order.marketplace_checkout}
                            currency={order.currency}
                            action={action}
                            reload={state.reload}
                        />
                    ) : (
                        <article key={order.id} className="ma-card">
                            <div className="ma-item-heading">
                                <div>
                                    <h2>
                                        {order.item_title}
                                        <AdminInfo
                                            label="Buyurtma to‘lovi"
                                            text="Buyurtma kodi, sotuvchi va eskrouda qayd etiladigan summani ko‘rsatadi."
                                        />
                                    </h2>
                                    <p className="ma-muted">
                                        {order.order_code} ·{' '}
                                        {order.vendor?.company_name}
                                    </p>
                                </div>
                                <strong>
                                    {marketplaceMoney(
                                        order.total_amount,
                                        order.currency,
                                    )}
                                </strong>
                            </div>
                            <form
                                className="ma-inline-form"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    const form = new FormData(
                                        event.currentTarget,
                                    );
                                    void action.run(async () => {
                                        await marketplaceApi(
                                            `/api/marketplace/orders/${order.id}/escrow`,
                                            {
                                                method: 'PUT',
                                                body: {
                                                    gateway_ref:
                                                        form.get('gateway_ref'),
                                                    amount: order.total_amount,
                                                    currency: order.currency,
                                                },
                                            },
                                        );
                                        state.reload();
                                    }, 'To‘lov eskrouda qayd etildi.');
                                }}
                            >
                                <label className="ma-grow">
                                    Tasdiqlangan to‘lov raqami
                                    <input
                                        required
                                        name="gateway_ref"
                                        maxLength={191}
                                    />
                                </label>
                                <button
                                    className="ma-button"
                                    disabled={action.busy}
                                >
                                    To‘lovni qayd etish
                                </button>
                                <AdminInfo
                                    label="To‘lovni qayd etish"
                                    text="Tasdiqlangan tranzaksiya raqamini kiriting va to‘lovni shu buyurtmaning eskrousida qayd eting."
                                />
                            </form>
                        </article>
                    )
                }
            </RecordWorkspace>
            {state.data && (
                <Pagination data={state.data} change={setPage} showHelp />
            )}
        </>
    );
}

function CheckoutPaymentForm({
    checkout,
    currency,
    action,
    reload,
}: {
    checkout: CheckoutPayment;
    currency: string;
    action: ReturnType<typeof useMarketplaceAction>;
    reload: () => void;
}) {
    const endpoint =
        '/api/admin/payments/checkouts/' +
        encodeURIComponent(checkout.reference);
    const hosted =
        checkout.payment_method === 'payme' ||
        checkout.payment_method === 'click';
    const needsLink = hosted && !checkout.payment_url;

    return (
        <article className="ma-card">
            <div className="ma-item-heading">
                <div>
                    <h2>
                        {paymentMethods[checkout.payment_method].title}
                        <AdminInfo
                            label="Savatcha to‘lovi"
                            text="Bir to‘lovga biriktirilgan buyurtmalarning jami summasi va xaridor aloqa ma’lumotlarini ko‘rsatadi."
                        />
                    </h2>
                    <p className="ma-muted">{checkout.reference}</p>
                </div>
                <strong>{marketplaceMoney(checkout.total, currency)}</strong>
            </div>
            <p className="ma-copy">
                {checkout.customer} · {checkout.phone} · {checkout.email}
            </p>
            {checkout.note && <p className="ma-copy">{checkout.note}</p>}
            {needsLink ? (
                <form
                    className="ma-inline-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        void action.run(async () => {
                            await marketplaceApi(endpoint + '/link', {
                                method: 'PUT',
                                body: { url: data.get('url') },
                            });
                            reload();
                        }, 'Rasmiy to‘lov havolasi xaridorga ko‘rsatildi.');
                    }}
                >
                    <label className="ma-grow">
                        Merchant kabinetida yaratilgan to‘lov havolasi
                        <input
                            required
                            type="url"
                            name="url"
                            maxLength={2000}
                        />
                    </label>
                    <button className="ma-button" disabled={action.busy}>
                        Havolani saqlash
                    </button>
                    <AdminInfo
                        label="To‘lov havolasi"
                        text="Merchant kabinetida yaratilgan rasmiy to‘lov havolasini kiriting. Saqlangach u xaridorga ko‘rsatiladi."
                    />
                </form>
            ) : (
                <form
                    className="ma-inline-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        void action.run(async () => {
                            await marketplaceApi(endpoint + '/confirm', {
                                method: 'PUT',
                                body: {
                                    reference: data.get('reference'),
                                    amount: data.get('amount'),
                                    currency,
                                },
                            });
                            reload();
                        }, 'To‘lov barcha buyurtmalar uchun eskrouda qayd etildi.');
                    }}
                >
                    <label className="ma-grow">
                        Bank yoki merchantdagi tranzaksiya raqami
                        <input required name="reference" maxLength={191} />
                    </label>
                    <label>
                        Tushgan summa ({currency})
                        <input
                            required
                            name="amount"
                            inputMode="decimal"
                            maxLength={25}
                        />
                    </label>
                    <button className="ma-button" disabled={action.busy}>
                        To‘lovni tasdiqlash
                    </button>
                    <AdminInfo
                        label="To‘lovni tasdiqlash"
                        text="Tranzaksiya raqami va amalda tushgan summani kiriting. Tasdiqlangach, to‘lov tegishli buyurtmalar eskrousida qayd etiladi."
                    />
                </form>
            )}
        </article>
    );
}
