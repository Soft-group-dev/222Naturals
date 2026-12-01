import { Link } from '@inertiajs/react';
import { Check, MessageSquareText, Star } from 'lucide-react';
import { useId, useState } from 'react';
import { Pagination } from '@/components/admin/shared';
import {
    marketplaceApi,
    useMarketplaceAction,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';
import { login } from '@/routes';

export type CatalogFilters = {
    q: string;
    page: number;
    kind?: string;
    category?: string;
    min_price?: string;
    max_price?: string;
    from?: 'search';
};

type Review = { rating: number; comment: string | null };
type ReviewData = {
    average: number | null;
    count: number;
    mine: Review | null;
    comments: Page<Review & { id: number }>;
};

const commentLimit = 1000;

export default function ProductReviews({
    product,
    account,
    heading = true,
    catalogFilters,
}: {
    product: string;
    account: boolean;
    heading?: boolean;
    catalogFilters?: CatalogFilters;
}) {
    const formId = useId();
    const [page, setPage] = useState(1);
    const [draft, setDraft] = useState<Review>();
    const url = `/api/marketplace/products/${product}/reviews`;
    const { data, error, loading, reload } = useMarketplaceData<ReviewData>(
        `${url}?page=${page}`,
    );
    const { busy, notice, run } = useMarketplaceAction();
    const review = draft ?? data?.mine ?? { rating: 0, comment: '' };
    const comment = review.comment ?? '';

    return (
        <div className="product-reviews">
            {(heading || data) && (
                <header className="product-reviews-header">
                    {heading && (
                        <h2>
                            <span className="product-reviews-icon">
                                <MessageSquareText
                                    size={21}
                                    aria-hidden="true"
                                />
                            </span>
                            Baholar va izohlar
                        </h2>
                    )}
                    {data && (
                        <p
                            className="product-reviews-summary"
                            data-rated={data.average !== null}
                        >
                            <Star size={16} aria-hidden="true" />
                            {data.average === null ? (
                                'Hali baho berilmagan'
                            ) : (
                                <>
                                    <strong>
                                        {data.average.toFixed(1)} / 5
                                    </strong>
                                    <span>{data.count} ta baho</span>
                                </>
                            )}
                        </p>
                    )}
                </header>
            )}
            {loading && (
                <p className="product-review-feedback" role="status">
                    Baholar yuklanmoqda…
                </p>
            )}
            {error && (
                <p className="product-review-feedback" role="alert">
                    Baholarni yuklab bo‘lmadi.{' '}
                    <button
                        type="button"
                        className="product-reviews-link"
                        onClick={reload}
                    >
                        Qayta urinish
                    </button>
                </p>
            )}
            {account ? (
                <form
                    className="product-review-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void run(async () => {
                            await marketplaceApi<void>(url, {
                                method: 'PUT',
                                body: review,
                            });
                            setPage(1);
                            reload();
                        }, 'Bahoyingiz saqlandi.');
                    }}
                >
                    <fieldset disabled={busy || !data}>
                        <legend>Bahoyingiz</legend>
                        <div className="product-review-stars">
                            {[1, 2, 3, 4, 5].map((rating) => (
                                <label
                                    key={rating}
                                    data-filled={rating <= review.rating}
                                >
                                    <input
                                        type="radio"
                                        name={`${formId}-rating`}
                                        value={rating}
                                        checked={review.rating === rating}
                                        onChange={() =>
                                            setDraft({ ...review, rating })
                                        }
                                        className="sr-only"
                                        required
                                    />
                                    <Star size={22} aria-hidden="true" />
                                    <span className="sr-only">
                                        {rating} yulduz
                                    </span>
                                </label>
                            ))}
                        </div>
                        <div className="product-review-comment">
                            <label htmlFor={`${formId}-comment`}>
                                Izoh <span>(ixtiyoriy)</span>
                            </label>
                            <textarea
                                id={`${formId}-comment`}
                                rows={3}
                                maxLength={commentLimit}
                                placeholder="Tajribangizni yozing…"
                                value={comment}
                                onChange={(event) =>
                                    setDraft({
                                        ...review,
                                        comment: event.target.value,
                                    })
                                }
                            />
                        </div>
                        <div className="product-review-actions">
                            <span aria-hidden="true">
                                {comment.length} / {commentLimit}
                            </span>
                            <button
                                type="submit"
                                className="button button--primary"
                                disabled={review.rating === 0}
                            >
                                <Check size={18} aria-hidden="true" />
                                {busy ? 'Saqlanmoqda…' : 'Bahoni saqlash'}
                            </button>
                        </div>
                    </fieldset>
                </form>
            ) : (
                <Link
                    href={login({
                        query: {
                            review: product,
                            ...catalogFilters,
                        },
                    })}
                    className="product-reviews-link product-reviews-sign-in"
                >
                    Baho va izoh qoldirish uchun kiring
                </Link>
            )}
            {notice && (
                <p
                    className="product-review-feedback"
                    data-success={notice.success}
                    role={notice.success ? 'status' : 'alert'}
                >
                    {notice.text}
                </p>
            )}
            {data && data.comments.total === 0 && (
                <p className="product-review-empty">
                    <MessageSquareText size={18} aria-hidden="true" />
                    Hali izoh yozilmagan.
                </p>
            )}
            {data && data.comments.total > 0 && (
                <>
                    <ul
                        className="product-review-list"
                        aria-label="Yozma izohlar"
                    >
                        {data.comments.data.map(({ id, rating, comment }) => (
                            <li key={id}>
                                <span>
                                    <Star
                                        size={15}
                                        fill="currentColor"
                                        aria-hidden="true"
                                    />{' '}
                                    {rating} / 5
                                </span>
                                <p>{comment}</p>
                            </li>
                        ))}
                    </ul>
                    <Pagination data={data.comments} change={setPage} />
                </>
            )}
        </div>
    );
}
