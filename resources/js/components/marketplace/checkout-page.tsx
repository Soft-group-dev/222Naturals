import { router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CreditCard,
    FileText,
    Landmark,
    LockKeyhole,
    Package,
    ShoppingBag,
    Truck,
    X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { CartEntry } from '@/components/MarketplaceApp';
import {
    marketplaceApi,
    marketplaceMoney,
    marketplaceStatuses,
    useMarketplaceAction,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import { deliveryMethods, paymentMethods } from '@/lib/marketplace-checkout';
import type {
    CheckoutOptions,
    CheckoutReceipt,
    DeliveryMethod,
    PaymentMethod,
} from '@/lib/marketplace-checkout';

type Quote = {
    items: Record<number, { subtotal: string; currency: string }>;
    totals: Record<string, string>;
    requires_shipping: boolean;
    options: CheckoutOptions;
};

const steps = ['Aloqa va yetkazish', 'To‘lov usuli', 'Buyurtmani tekshirish'];
const paymentIcons = {
    invoice: FileText,
    bank_transfer: Landmark,
    payme: CreditCard,
    click: CreditCard,
};

function Receipt({
    receipt,
    refresh,
    refreshing,
}: {
    receipt: CheckoutReceipt;
    refresh: () => void;
    refreshing: boolean;
}) {
    const refunded = receipt.orders.filter(
        ({ status }) => status === 'refunded',
    ).length;
    const paid = Boolean(receipt.payment_reference);
    const state =
        refunded === receipt.orders.length
            ? 'To‘lov qaytarilgan'
            : refunded > 0
              ? 'To‘lov qisman qaytarilgan'
              : paid
                ? 'To‘lov tasdiqlangan'
                : 'To‘lov kutilmoqda';

    return (
        <div className="checkout-page-layout">
            <section className="checkout-form-card checkout-receipt">
                <div className="checkout-state" role="status">
                    <span>
                        <Check size={19} />
                    </span>
                    <div>
                        <h2>Buyurtma qabul qilindi</h2>
                        <p>{state}</p>
                    </div>
                </div>
                <dl className="checkout-info-grid">
                    <div>
                        <dt>Qabul qiluvchi</dt>
                        <dd>{receipt.customer}</dd>
                        <dd>{receipt.phone}</dd>
                        <dd>{receipt.email}</dd>
                    </div>
                    <div>
                        <dt>Yetkazish</dt>
                        <dd>{deliveryMethods[receipt.delivery_method]}</dd>
                        {receipt.address && <dd>{receipt.address}</dd>}
                    </div>
                    <div>
                        <dt>To‘lov usuli</dt>
                        <dd>{paymentMethods[receipt.payment_method].title}</dd>
                        {paid && <dd>{receipt.payment_reference}</dd>}
                    </div>
                    {receipt.note && (
                        <div>
                            <dt>Buyurtma izohi</dt>
                            <dd>{receipt.note}</dd>
                        </div>
                    )}
                </dl>
                {!paid && receipt.payment_url && (
                    <a
                        className="button button--primary"
                        href={receipt.payment_url}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        {paymentMethods[receipt.payment_method].title} orqali
                        to‘lash <ArrowRight size={17} />
                    </a>
                )}
                {!paid && receipt.bank_details && (
                    <div className="checkout-payment-instructions">
                        <h3>Bank rekvizitlari</h3>
                        <p>{receipt.bank_details}</p>
                        <span>
                            To‘lov izohiga rasmiylashtirish raqamini yozing.
                        </span>
                    </div>
                )}
                {!paid && !receipt.bank_details && !receipt.payment_url && (
                    <p className="checkout-copy">
                        {receipt.payment_method === 'invoice'
                            ? 'Hisob rekvizitlarini olish uchun rasmiylashtirish raqamini sotuvchiga yuboring.'
                            : 'Rasmiy to‘lov havolasi moliya bo‘limi yuborgandan keyin shu yerda chiqadi.'}
                    </p>
                )}
                <p className="checkout-reference">
                    <strong>Rasmiylashtirish raqami</strong>
                    <span>{receipt.reference}</span>
                </p>
                <div className="checkout-actions">
                    <a className="button button--primary" href="/#shop">
                        Xaridni davom ettirish
                    </a>
                    {!paid && (
                        <button
                            type="button"
                            className="checkout-back"
                            onClick={refresh}
                            disabled={refreshing}
                        >
                            Holatni yangilash
                        </button>
                    )}
                </div>
            </section>
            <aside className="order-card checkout-summary">
                <h2>Buyurtma tarkibi</h2>
                {receipt.orders.map((order) => (
                    <div className="summary-item" key={order.id}>
                        <Package size={21} aria-hidden="true" />
                        <span>
                            {order.item_title}
                            <small>{order.order_code}</small>
                            <small>
                                {marketplaceStatuses[order.status] ??
                                    order.status}
                            </small>
                        </span>
                        <b className="checkout-line-price">
                            {marketplaceMoney(
                                order.total_amount,
                                order.currency,
                            )}
                        </b>
                    </div>
                ))}
                {receipt.currency && (
                    <div className="order-total">
                        <span>Jami</span>
                        <strong>
                            {marketplaceMoney(receipt.total, receipt.currency)}
                        </strong>
                    </div>
                )}
            </aside>
        </div>
    );
}

export default function CheckoutPage({
    entries,
    customerName,
    customerEmail,
    canBuy,
    city,
    onPlaced,
    onRemove,
}: {
    entries: CartEntry[];
    customerName?: string;
    customerEmail?: string;
    canBuy: boolean;
    city: string;
    onPlaced: (uids: string[]) => void;
    onRemove: (uid: string) => void;
}) {
    const { url } = usePage();
    const [newReceipt, setNewReceipt] = useState<CheckoutReceipt>();
    const [receiptRef, setReceiptRef] = useState(() =>
        new URL(url, 'http://localhost').searchParams.get('receipt'),
    );
    const receipt = useMarketplaceData<CheckoutReceipt>(
        receiptRef
            ? '/api/marketplace/checkout/' + encodeURIComponent(receiptRef)
            : '',
    );
    const [step, setStep] = useState(0);
    const [contact, setContact] = useState({
        customer: customerName ?? '',
        phone: '',
        email: customerEmail ?? '',
        address: '',
        note: '',
    });
    const [delivery, setDelivery] = useState<'courier' | 'pickup'>('courier');
    const [method, setMethod] = useState<PaymentMethod>('invoice');
    const action = useMarketplaceAction();
    const request = useRef<{ cart: string; key: string }>(null);
    const [validation, setValidation] = useState('');
    const [submitLock, setSubmitLock] = useState(false);
    const available = entries.filter(({ sku }) => sku);
    const unavailable = entries.filter(({ sku }) => !sku);
    const cart = available.map((entry) => ({
        sku_id: entry.sku!.id,
        quantity: entry.qty,
    }));
    const quoteQuery = new URLSearchParams();
    cart.forEach(({ sku_id, quantity }, index) => {
        quoteQuery.set('items[' + index + '][sku_id]', String(sku_id));
        quoteQuery.set('items[' + index + '][quantity]', String(quantity));
    });
    const cartKey = quoteQuery.toString();
    const quote = useMarketplaceData<Quote>(
        canBuy && cart.length > 0 && !receiptRef
            ? '/api/marketplace/checkout?' + cartKey
            : '',
    );
    const settings = useMarketplaceData<CheckoutOptions>(
        !quote.data && !receiptRef ? '/api/marketplace/checkout/options' : '',
    );
    const options = quote.data?.options ?? settings.data;
    const totals = Object.entries(quote.data?.totals ?? {});
    const requiresShipping =
        quote.data?.requires_shipping ??
        entries.some(({ item }) => item.kind === 'physical');
    const deliveryMethod: DeliveryMethod = requiresShipping
        ? delivery
        : 'digital';
    const isPaymentEnabled = (payment: PaymentMethod) =>
        Boolean(options?.payment_methods[payment]) &&
        (payment === 'invoice' ||
            totals.length === 0 ||
            (totals.length === 1 && totals[0][0] === 'UZS'));
    const ready =
        canBuy && quote.data && totals.length === 1 && isPaymentEnabled(method);
    const currentReceipt = receipt.data ?? newReceipt;
    const busy = action.busy || submitLock;

    async function placeOrder() {
        const prices = quote.data;
        if (busy || !ready || !prices) return;
        setSubmitLock(true);

        try {
            const fingerprint = Array.from(
                new Uint8Array(
                    await crypto.subtle.digest(
                        'SHA-256',
                        new TextEncoder().encode(
                            (customerEmail ?? '') + '|' + cartKey,
                        ),
                    ),
                ),
                (byte) => byte.toString(16).padStart(2, '0'),
            ).join('');
            const storageKey = 'marketplace-checkout-' + fingerprint;
            let requestKey =
                request.current?.cart === cartKey
                    ? request.current.key
                    : crypto.randomUUID();
            try {
                requestKey = sessionStorage.getItem(storageKey) ?? requestKey;
                sessionStorage.setItem(storageKey, requestKey);
            } catch {}
            request.current = { cart: cartKey, key: requestKey };

            await action.run(async () => {
                const result = await marketplaceApi<CheckoutReceipt>(
                    '/api/marketplace/checkout',
                    {
                        method: 'POST',
                        body: {
                            request_key: requestKey,
                            customer: contact.customer,
                            phone: contact.phone,
                            email: contact.email,
                            delivery_method: deliveryMethod,
                            shipping_address:
                                deliveryMethod === 'courier'
                                    ? contact.address
                                    : null,
                            note: contact.note,
                            payment_method: method,
                            items: cart.map((item) => ({
                                ...item,
                                expected_subtotal:
                                    prices.items[item.sku_id].subtotal,
                                expected_currency:
                                    prices.items[item.sku_id].currency,
                            })),
                        },
                    },
                );
                setNewReceipt(result);
                setReceiptRef(result.reference);
                router.replace({
                    url:
                        '/checkout?receipt=' +
                        encodeURIComponent(result.reference),
                    preserveState: true,
                    preserveScroll: true,
                });
                onPlaced(available.map(({ uid }) => uid));
                try {
                    sessionStorage.removeItem(storageKey);
                } catch {}
                request.current = null;
            });
        } catch {
            setValidation(
                'Buyurtmani yuborib bo‘lmadi. Sahifani xavfsiz ulanish orqali ochib, qayta urinib ko‘ring.',
            );
        } finally {
            setSubmitLock(false);
        }
    }

    return (
        <main className="page-main shell market-checkout">
            <div className="checkout-heading">
                <a className="checkout-back" href="/cart">
                    <ArrowLeft size={16} aria-hidden="true" /> Savatga qaytish
                </a>
                <h1>
                    {receiptRef
                        ? 'Buyurtma tafsilotlari'
                        : 'Buyurtmani rasmiylashtirish'}
                </h1>
            </div>
            {receiptRef ? (
                currentReceipt ? (
                    <Receipt
                        receipt={currentReceipt}
                        refresh={receipt.reload}
                        refreshing={receipt.loading}
                    />
                ) : (
                    <section className="checkout-form-card">
                        <p role={receipt.error ? 'alert' : 'status'}>
                            {receipt.error
                                ? 'Buyurtma tafsilotlarini yuklab bo‘lmadi.'
                                : 'Buyurtma yuklanmoqda…'}
                        </p>
                        {receipt.error && (
                            <a
                                className="checkout-back"
                                href={
                                    customerName === undefined ? '/login' : '/'
                                }
                            >
                                {customerName === undefined
                                    ? 'Tizimga kirish'
                                    : 'Bosh sahifaga qaytish'}
                            </a>
                        )}
                    </section>
                )
            ) : entries.length === 0 ? (
                <section className="cart-page-empty">
                    <span>
                        <ShoppingBag size={28} aria-hidden="true" />
                    </span>
                    <h2>Rasmiylashtirish uchun mahsulot tanlang</h2>
                    <a className="button button--primary" href="/#shop">
                        Katalogga o‘tish
                    </a>
                </section>
            ) : (
                <>
                    <ol
                        className="checkout-steps"
                        aria-label="Rasmiylashtirish bosqichlari"
                    >
                        {steps.map((title, index) => (
                            <li
                                key={title}
                                aria-current={
                                    index === step ? 'step' : undefined
                                }
                            >
                                <button
                                    type="button"
                                    disabled={index >= step || busy}
                                    onClick={() => setStep(index)}
                                >
                                    <span>
                                        {index < step ? (
                                            <Check
                                                size={14}
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            index + 1
                                        )}
                                    </span>
                                    {title}
                                </button>
                            </li>
                        ))}
                    </ol>
                    <div className="checkout-page-layout">
                        <form
                            id="storefront-checkout"
                            className="checkout-form-card"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setValidation('');
                                if (step < 2) {
                                    setStep(step + 1);
                                } else {
                                    void placeOrder();
                                }
                            }}
                        >
                            <div className="checkout-section-title">
                                <h2>{steps[step]}</h2>
                            </div>
                            {step === 0 && (
                                <fieldset
                                    className="form-grid checkout-fields"
                                    disabled={busy}
                                >
                                    <label>
                                        Ism va familiya
                                        <input
                                            name="customer"
                                            autoComplete="name"
                                            value={contact.customer}
                                            onChange={(event) =>
                                                setContact({
                                                    ...contact,
                                                    customer:
                                                        event.target.value,
                                                })
                                            }
                                            required
                                            maxLength={255}
                                        />
                                    </label>
                                    <label>
                                        Telefon raqami
                                        <input
                                            name="phone"
                                            type="tel"
                                            autoComplete="tel"
                                            placeholder="+998 90 123 45 67"
                                            value={contact.phone}
                                            onChange={(event) =>
                                                setContact({
                                                    ...contact,
                                                    phone: event.target.value,
                                                })
                                            }
                                            required
                                            minLength={7}
                                            maxLength={64}
                                        />
                                    </label>
                                    <label className="full">
                                        Elektron pochta
                                        <input
                                            name="email"
                                            type="email"
                                            autoComplete="email"
                                            value={contact.email}
                                            onChange={(event) =>
                                                setContact({
                                                    ...contact,
                                                    email: event.target.value,
                                                })
                                            }
                                            required
                                            maxLength={255}
                                        />
                                    </label>
                                    {requiresShipping ? (
                                        <>
                                            <div className="full checkout-delivery">
                                                <h3>Yetkazish usuli</h3>
                                                <div className="checkout-choice-list">
                                                    <label className="checkout-choice">
                                                        <input
                                                            type="radio"
                                                            name="delivery"
                                                            checked={
                                                                delivery ===
                                                                'courier'
                                                            }
                                                            onChange={() =>
                                                                setDelivery(
                                                                    'courier',
                                                                )
                                                            }
                                                        />
                                                        <Truck size={21} />
                                                        <span>
                                                            <strong>
                                                                Kuryer orqali
                                                            </strong>
                                                            <small>
                                                                Ko‘rsatilgan
                                                                manzilga
                                                                yetkaziladi.
                                                            </small>
                                                        </span>
                                                    </label>
                                                    {options?.pickup_address && (
                                                        <label className="checkout-choice">
                                                            <input
                                                                type="radio"
                                                                name="delivery"
                                                                checked={
                                                                    delivery ===
                                                                    'pickup'
                                                                }
                                                                onChange={() =>
                                                                    setDelivery(
                                                                        'pickup',
                                                                    )
                                                                }
                                                            />
                                                            <Package
                                                                size={21}
                                                            />
                                                            <span>
                                                                <strong>
                                                                    Olib ketish
                                                                </strong>
                                                                <small>
                                                                    {
                                                                        options.pickup_address
                                                                    }
                                                                </small>
                                                            </span>
                                                        </label>
                                                    )}
                                                </div>
                                            </div>
                                            {delivery === 'courier' && (
                                                <label className="full">
                                                    Yetkazib berish manzili
                                                    <input
                                                        name="shipping_address"
                                                        autoComplete="street-address"
                                                        placeholder={
                                                            city +
                                                            ', ko‘cha va uy raqami'
                                                        }
                                                        value={contact.address}
                                                        onChange={(event) =>
                                                            setContact({
                                                                ...contact,
                                                                address:
                                                                    event.target
                                                                        .value,
                                                            })
                                                        }
                                                        required
                                                        maxLength={255}
                                                    />
                                                </label>
                                            )}
                                        </>
                                    ) : (
                                        <p className="full checkout-delivery-note">
                                            <Package size={18} /> Raqamli
                                            mahsulot va xizmatlar uchun pochta
                                            manzili kerak emas.
                                        </p>
                                    )}
                                    <label className="full">
                                        Buyurtma izohi <small>Ixtiyoriy</small>
                                        <textarea
                                            name="note"
                                            value={contact.note}
                                            onChange={(event) =>
                                                setContact({
                                                    ...contact,
                                                    note: event.target.value,
                                                })
                                            }
                                            maxLength={1000}
                                            rows={3}
                                        />
                                    </label>
                                </fieldset>
                            )}
                            {step === 1 && (
                                <fieldset
                                    className="checkout-fields checkout-choice-list"
                                    disabled={busy}
                                >
                                    <legend className="sr-only">
                                        To‘lov usullari
                                    </legend>
                                    {(
                                        Object.keys(
                                            paymentMethods,
                                        ) as PaymentMethod[]
                                    ).map((key) => {
                                        const Icon = paymentIcons[key];
                                        const enabled = isPaymentEnabled(key);
                                        return (
                                            <label
                                                className="checkout-choice"
                                                key={key}
                                            >
                                                <input
                                                    type="radio"
                                                    name="payment_method"
                                                    value={key}
                                                    checked={method === key}
                                                    disabled={!enabled}
                                                    onChange={() =>
                                                        setMethod(key)
                                                    }
                                                />
                                                <Icon
                                                    size={21}
                                                    aria-hidden="true"
                                                />
                                                <span>
                                                    <strong>
                                                        {
                                                            paymentMethods[key]
                                                                .title
                                                        }
                                                    </strong>
                                                    <small>
                                                        {enabled
                                                            ? paymentMethods[
                                                                  key
                                                              ].description
                                                            : 'Hozir mavjud emas'}
                                                    </small>
                                                </span>
                                            </label>
                                        );
                                    })}
                                </fieldset>
                            )}
                            {step === 2 && (
                                <dl className="checkout-info-grid">
                                    <div>
                                        <dt>Qabul qiluvchi</dt>
                                        <dd>{contact.customer}</dd>
                                        <dd>{contact.phone}</dd>
                                        <dd>{contact.email}</dd>
                                        <button
                                            type="button"
                                            className="checkout-back"
                                            onClick={() => setStep(0)}
                                            disabled={busy}
                                        >
                                            Tahrirlash
                                        </button>
                                    </div>
                                    <div>
                                        <dt>Yetkazish</dt>
                                        <dd>
                                            {deliveryMethods[deliveryMethod]}
                                        </dd>
                                        {requiresShipping && (
                                            <dd>
                                                {delivery === 'pickup'
                                                    ? options?.pickup_address
                                                    : contact.address}
                                            </dd>
                                        )}
                                    </div>
                                    <div>
                                        <dt>To‘lov</dt>
                                        <dd>{paymentMethods[method].title}</dd>
                                        <button
                                            type="button"
                                            className="checkout-back"
                                            onClick={() => setStep(1)}
                                            disabled={busy}
                                        >
                                            O‘zgartirish
                                        </button>
                                    </div>
                                    {contact.note && (
                                        <div>
                                            <dt>Buyurtma izohi</dt>
                                            <dd>{contact.note}</dd>
                                        </div>
                                    )}
                                </dl>
                            )}
                        </form>
                        <aside className="order-card checkout-summary">
                            <h2>Buyurtma tarkibi</h2>
                            {available.map((entry) => {
                                const price = quote.data?.items[entry.sku!.id];
                                const optionsText = Object.values(
                                    entry.selectedOptions ?? {},
                                ).join(' · ');
                                return (
                                    <div
                                        className="summary-item"
                                        key={entry.uid}
                                    >
                                        {entry.item.image ? (
                                            <img
                                                src={entry.item.image}
                                                alt=""
                                            />
                                        ) : (
                                            <Package
                                                size={23}
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span>
                                            {entry.item.title} × {entry.qty}
                                            {optionsText && (
                                                <small>{optionsText}</small>
                                            )}
                                            <small>
                                                {marketplaceMoney(
                                                    price?.subtotal ??
                                                        (entry.unitPrice ??
                                                            entry.item.price) *
                                                            entry.qty,
                                                    price?.currency ??
                                                        entry.sku!.currency,
                                                )}
                                            </small>
                                        </span>
                                    </div>
                                );
                            })}
                            {unavailable.length > 0 && (
                                <div className="checkout-unavailable">
                                    <p>Savdoda mavjud bo‘lmagan mahsulotlar</p>
                                    <ul>
                                        {unavailable.map((entry) => (
                                            <li key={entry.uid}>
                                                <span>{entry.item.title}</span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onRemove(entry.uid)
                                                    }
                                                    aria-label={
                                                        entry.item.title +
                                                        ' savatdan olib tashlash'
                                                    }
                                                    disabled={busy}
                                                >
                                                    <X size={17} />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            {totals.length === 1 && (
                                <>
                                    <div>
                                        <span>Mahsulotlar</span>
                                        <b>
                                            {marketplaceMoney(
                                                totals[0][1],
                                                totals[0][0],
                                            )}
                                        </b>
                                    </div>
                                    <div>
                                        <span>Yetkazish</span>
                                        <b>
                                            {requiresShipping
                                                ? 'Bepul'
                                                : 'Elektron'}
                                        </b>
                                    </div>
                                    <div className="order-total">
                                        <span>Jami</span>
                                        <strong>
                                            {marketplaceMoney(
                                                totals[0][1],
                                                totals[0][0],
                                            )}
                                        </strong>
                                    </div>
                                </>
                            )}
                            {quote.loading && (
                                <p role="status">Narxlar tekshirilmoqda…</p>
                            )}
                            {totals.length > 1 && (
                                <p className="checkout-copy" role="alert">
                                    Turli valyutadagi mahsulotlarni alohida
                                    rasmiylashtiring.
                                </p>
                            )}
                            {(validation ||
                                quote.error ||
                                action.notice?.success === false) && (
                                <div className="checkout-feedback" role="alert">
                                    <p>
                                        {validation ||
                                            quote.error ||
                                            action.notice?.text}
                                    </p>
                                    {quote.error && (
                                        <button
                                            type="button"
                                            className="checkout-back"
                                            onClick={quote.reload}
                                        >
                                            Narxlarni qayta tekshirish
                                        </button>
                                    )}
                                    {action.notice?.success === false &&
                                        !quote.error && (
                                            <button
                                                type="button"
                                                className="checkout-back"
                                                onClick={quote.reload}
                                            >
                                                Narxni yangilash
                                            </button>
                                        )}
                                </div>
                            )}
                            {available.length === 0 ? (
                                <>
                                    <section className="checkout-method-preview">
                                        <h3>To‘lov usullari</h3>
                                        <ul>
                                            {(
                                                Object.keys(
                                                    paymentMethods,
                                                ) as PaymentMethod[]
                                            ).map((name) => (
                                                <li key={name}>
                                                    <span>
                                                        {
                                                            paymentMethods[name]
                                                                .title
                                                        }
                                                    </span>
                                                    <small>
                                                        {options
                                                            ? isPaymentEnabled(
                                                                  name,
                                                              )
                                                                ? 'Mavjud'
                                                                : 'Hozir mavjud emas'
                                                            : 'Tekshirilmoqda…'}
                                                    </small>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                    <a
                                        className="button button--primary wide"
                                        href="/#shop"
                                    >
                                        Katalogga o‘tish
                                    </a>
                                </>
                            ) : customerName === undefined ? (
                                <a
                                    className="button button--primary wide"
                                    href="/login"
                                >
                                    Tizimga kirish
                                </a>
                            ) : canBuy ? (
                                <button
                                    className="button button--primary wide"
                                    form="storefront-checkout"
                                    disabled={busy || (step !== 0 && !ready)}
                                >
                                    {busy
                                        ? 'Yuborilmoqda…'
                                        : step === 0
                                          ? 'To‘lov usuliga o‘tish'
                                          : step === 1
                                            ? 'Buyurtmani tekshirish'
                                            : 'Buyurtmani tasdiqlash'}
                                    {!busy &&
                                        (step === 2 ? (
                                            <Check size={18} />
                                        ) : (
                                            <ArrowRight size={18} />
                                        ))}
                                </button>
                            ) : (
                                <p>
                                    Bu akkauntda xarid qilish ruxsati mavjud
                                    emas.
                                </p>
                            )}
                            {available.length > 0 && (
                                <p className="checkout-safe">
                                    <LockKeyhole size={14} /> To‘lov faqat
                                    tasdiqdan keyin qayd etiladi.
                                </p>
                            )}
                        </aside>
                    </div>
                </>
            )}
        </main>
    );
}
