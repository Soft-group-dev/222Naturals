import { useState } from 'react';
import type { CatalogFilters } from './product-reviews';

export type SearchFilters = Omit<CatalogFilters, 'page' | 'from'>;
export type FilterOption = { id: string; label: string };

export default function CatalogFiltersForm({
    filters,
    kinds,
    categories,
    apply,
}: {
    filters: SearchFilters;
    kinds: FilterOption[];
    categories: FilterOption[];
    apply: (filters: SearchFilters) => void;
}) {
    const [error, setError] = useState('');

    return (
        <form
            action="/search"
            method="get"
            aria-label="Qidiruv natijalarini filtrlash"
            className="catalog-search-form"
            onSubmit={(event) => {
                event.preventDefault();
                const fields = new FormData(event.currentTarget);
                const text = (name: string) => {
                    const value = fields.get(name);
                    return typeof value === 'string' ? value.trim() : '';
                };
                const min = text('min_price');
                const max = text('max_price');
                if (min && max && Number(min) > Number(max)) {
                    setError(
                        'Yuqori narx quyi narxdan kichik bo‘lmasligi kerak.',
                    );
                    event.currentTarget
                        .querySelector<HTMLInputElement>('[name="max_price"]')
                        ?.focus();
                    return;
                }

                setError('');
                apply({
                    q: filters.q,
                    kind: text('kind'),
                    category: text('category'),
                    min_price: min ? String(Number(min)) : undefined,
                    max_price: max ? String(Number(max)) : undefined,
                });
            }}
        >
            <input type="hidden" name="q" value={filters.q} />
            <fieldset>
                <legend>Toifalar</legend>
                <div className="catalog-search-category-list">
                    {[{ id: '', label: 'Barcha toifalar' }, ...categories].map(
                        ({ id, label }) => (
                            <label key={id}>
                                <input
                                    className="sr-only"
                                    type="radio"
                                    name="category"
                                    value={id}
                                    defaultChecked={
                                        id === (filters.category ?? '')
                                    }
                                />
                                <span>{label}</span>
                            </label>
                        ),
                    )}
                </div>
            </fieldset>
            <fieldset>
                <legend>Narx, so‘m</legend>
                <div className="catalog-search-prices">
                    <label>
                        Dan
                        <input
                            type="number"
                            name="min_price"
                            inputMode="numeric"
                            min={0}
                            max={999999999999}
                            step={1}
                            placeholder="0"
                            defaultValue={filters.min_price}
                        />
                    </label>
                    <label>
                        Gacha
                        <input
                            type="number"
                            name="max_price"
                            inputMode="numeric"
                            min={0}
                            max={999999999999}
                            step={1}
                            placeholder="—"
                            defaultValue={filters.max_price}
                            aria-invalid={Boolean(error)}
                            aria-describedby={
                                error ? 'catalog-search-error' : undefined
                            }
                        />
                    </label>
                </div>
            </fieldset>
            <label className="catalog-search-kind">
                Taklif turi
                <select name="kind" defaultValue={filters.kind ?? ''}>
                    <option value="">Barcha turlar</option>
                    {kinds.map((option) => (
                        <option key={option.id} value={option.id}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </label>
            {error && (
                <p role="alert" id="catalog-search-error">
                    {error}
                </p>
            )}
            <div className="catalog-search-actions">
                <button className="button button--primary" type="submit">
                    Filtrlarni qo‘llash
                </button>
                <button
                    className="button button--ghost"
                    type="button"
                    onClick={(event) => {
                        event.currentTarget.form?.reset();
                        setError('');
                        apply({ q: filters.q });
                    }}
                >
                    Filtrlarni tozalash
                </button>
            </div>
        </form>
    );
}
