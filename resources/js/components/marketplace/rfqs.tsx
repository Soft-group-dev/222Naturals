import { useState } from 'react';
import {
    Feedback,
    Pagination,
    RecordWorkspace,
    Status,
} from '@/components/admin/shared';
import {
    marketplaceApi,
    marketplaceMoney,
    useMarketplaceAction,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';

type Rfq = {
    id: number;
    title: string;
    status: string;
    quantity: number;
    currency: string;
    deadline: string;
    target_price: string | null;
    specifications: Record<string, unknown>;
};
type Quotation = {
    id: number;
    offered_price: string;
    delivery_days: number;
    notes: string | null;
    status: string;
    vendor?: { company_name: string } | null;
};

function QuoteList({ rfq, reload }: { rfq: Rfq; reload: () => void }) {
    const [page, setPage] = useState(1);
    const data = useMarketplaceData<Page<Quotation>>(
        `/api/marketplace/rfqs/${rfq.id}/quotations?page=${page}`,
    );
    const action = useMarketplaceAction();

    return (
        <div className="ma-stack">
            <Feedback {...data} notice={action.notice} />
            {data.data?.data.length === 0 && (
                <p className="ma-muted">Takliflar hali kelmagan.</p>
            )}
            {data.data?.data.map((quote) => (
                <div className="ma-card" key={quote.id}>
                    <div className="ma-item-heading">
                        <div>
                            <strong>
                                {quote.vendor?.company_name ?? 'Sotuvchi'}
                            </strong>
                            <p className="ma-muted">
                                {marketplaceMoney(
                                    quote.offered_price,
                                    rfq.currency,
                                )}{' '}
                                / dona · {quote.delivery_days} kun
                            </p>
                        </div>
                        <Status value={quote.status} />
                    </div>
                    {quote.notes && <p className="ma-copy">{quote.notes}</p>}
                    {rfq.status === 'open' && quote.status === 'pending' && (
                        <button
                            className="ma-button"
                            disabled={action.busy}
                            onClick={() =>
                                void action.run(async () => {
                                    await marketplaceApi(
                                        `/api/marketplace/rfqs/${rfq.id}/quotations/${quote.id}/accept`,
                                        { method: 'PUT' },
                                    );
                                    data.reload();
                                    reload();
                                }, 'Taklif qabul qilindi. Buyurtmalar bo‘limida ko‘rinadi.')
                            }
                        >
                            Taklifni qabul qilish
                        </button>
                    )}
                </div>
            ))}
            {data.data && <Pagination data={data.data} change={setPage} />}
        </div>
    );
}

export function Rfqs({
    vendorId,
    canSubmit = false,
}: {
    vendorId?: number;
    canSubmit?: boolean;
}) {
    const [page, setPage] = useState(1);
    const [active, setActive] = useState<number>();
    const state = useMarketplaceData<Page<Rfq>>(
        `/api/marketplace/${vendorId ? `vendors/${vendorId}/` : ''}rfqs?page=${page}`,
    );
    const action = useMarketplaceAction();

    return (
        <>
            {!vendorId && (
                <form
                    className="ma-card ma-form panel-rfq-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const element = event.currentTarget;
                        const form = new FormData(element);
                        const deadline = form.get('deadline');
                        if (typeof deadline !== 'string') return;
                        void action.run(async () => {
                            await marketplaceApi('/api/marketplace/rfqs', {
                                method: 'POST',
                                body: {
                                    title: form.get('title'),
                                    specifications: {
                                        talablar: form.get('details'),
                                    },
                                    quantity: Number(form.get('quantity')),
                                    currency: form.get('currency'),
                                    deadline: new Date(deadline).toISOString(),
                                    target_price:
                                        form.get('target_price') || null,
                                },
                            });
                            element.reset();
                            state.reload();
                        }, 'RFQ e’lon qilindi.');
                    }}
                >
                    <h2>Narx so‘rovi yaratish</h2>
                    <label>
                        Mahsulot yoki loyiha nomi
                        <input name="title" required maxLength={255} />
                    </label>
                    <label>
                        Talablar
                        <textarea
                            name="details"
                            required
                            maxLength={3500}
                            rows={3}
                        />
                    </label>
                    <div className="ma-inline-form">
                        <label>
                            Miqdor
                            <input
                                type="number"
                                name="quantity"
                                required
                                min={1}
                            />
                        </label>
                        <label>
                            Valyuta
                            <input
                                name="currency"
                                defaultValue="UZS"
                                required
                                pattern="[A-Z]{3}"
                            />
                        </label>
                        <label>
                            Maqsad narx / dona
                            <input
                                name="target_price"
                                inputMode="decimal"
                                type="number"
                                min="0"
                                step="0.0001"
                            />
                        </label>
                        <label>
                            Taklif muddati
                            <input
                                name="deadline"
                                type="datetime-local"
                                required
                            />
                        </label>
                    </div>
                    <button className="ma-button" disabled={action.busy}>
                        RFQ e’lon qilish
                    </button>
                </form>
            )}
            <Feedback {...state} notice={action.notice} />
            <RecordWorkspace
                data={state.data}
                empty="RFQ yozuvlari yo‘q."
                identify={(rfq) => ({
                    title: rfq.title,
                    description: `${rfq.quantity} dona`,
                    badge: <Status value={rfq.status} />,
                })}
            >
                {(rfq) => (
                    <article key={rfq.id} className="ma-card">
                        <div className="ma-item-heading">
                            <div>
                                <h2>{rfq.title}</h2>
                                <p className="ma-muted">
                                    {rfq.quantity} dona ·{' '}
                                    {new Date(rfq.deadline).toLocaleString(
                                        'uz-UZ',
                                    )}
                                </p>
                            </div>
                            <Status value={rfq.status} />
                        </div>
                        {Object.entries(rfq.specifications ?? {}).map(
                            ([key, value]) => (
                                <p className="ma-copy" key={key}>
                                    <strong>{key}</strong>{' '}
                                    {typeof value === 'string'
                                        ? value
                                        : JSON.stringify(value)}
                                </p>
                            ),
                        )}
                        {rfq.target_price && (
                            <p className="ma-muted">
                                Maqsad narx{' '}
                                {marketplaceMoney(
                                    rfq.target_price,
                                    rfq.currency,
                                )}{' '}
                                / dona
                            </p>
                        )}
                        {vendorId ? (
                            canSubmit && (
                                <details className="ma-details">
                                    <summary>Taklif yuborish</summary>
                                    <form
                                        className="ma-form"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            const form = new FormData(
                                                event.currentTarget,
                                            );
                                            void action.run(async () => {
                                                await marketplaceApi(
                                                    `/api/marketplace/vendors/${vendorId}/rfqs/${rfq.id}/quotations`,
                                                    {
                                                        method: 'POST',
                                                        body: {
                                                            offered_price:
                                                                form.get(
                                                                    'price',
                                                                ),
                                                            delivery_days:
                                                                Number(
                                                                    form.get(
                                                                        'days',
                                                                    ),
                                                                ),
                                                            notes: form.get(
                                                                'notes',
                                                            ),
                                                        },
                                                    },
                                                );
                                            }, 'Taklif yuborildi.');
                                        }}
                                    >
                                        <div className="ma-inline-form">
                                            <label>
                                                Birlik narxi ({rfq.currency})
                                                <input
                                                    name="price"
                                                    type="number"
                                                    step="0.0001"
                                                    min="0.0001"
                                                    required
                                                />
                                            </label>
                                            <label>
                                                Yetkazish (kun)
                                                <input
                                                    name="days"
                                                    type="number"
                                                    min="1"
                                                    required
                                                />
                                            </label>
                                        </div>
                                        <label>
                                            Izoh
                                            <textarea
                                                name="notes"
                                                rows={2}
                                                maxLength={5000}
                                            />
                                        </label>
                                        <button
                                            className="ma-button"
                                            disabled={action.busy}
                                        >
                                            Taklifni yuborish
                                        </button>
                                    </form>
                                </details>
                            )
                        ) : (
                            <>
                                <button
                                    type="button"
                                    className="ma-button ma-quiet"
                                    onClick={() =>
                                        setActive((id) =>
                                            id === rfq.id ? undefined : rfq.id,
                                        )
                                    }
                                    aria-expanded={active === rfq.id}
                                >
                                    {active === rfq.id
                                        ? 'Takliflarni yopish'
                                        : 'Takliflarni ko‘rish'}
                                </button>
                                {active === rfq.id && (
                                    <QuoteList
                                        rfq={rfq}
                                        reload={state.reload}
                                    />
                                )}
                            </>
                        )}
                    </article>
                )}
            </RecordWorkspace>
            {state.data && <Pagination data={state.data} change={setPage} />}
        </>
    );
}
