import { Link } from '@inertiajs/react';
import { ChevronDown, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import CatalogFiltersForm from './catalog-filters-form';
import type { FilterOption, SearchFilters } from './catalog-filters-form';

export type SearchSort = 'default' | 'price_asc' | 'price_desc';

const sortOptions = [
    { id: 'default', label: 'Tavsiya etilgan' },
    { id: 'price_asc', label: 'Arzonidan' },
    { id: 'price_desc', label: 'Qimmatidan' },
] satisfies { id: SearchSort; label: string }[];

export default function CatalogSearchResults({
    filters,
    filterKey,
    kinds,
    categories,
    apply,
    count,
    loading,
    sort,
    setSort,
    children,
}: {
    filters: SearchFilters;
    filterKey: string;
    kinds: FilterOption[];
    categories: FilterOption[];
    apply: (filters: SearchFilters) => void;
    count: number | undefined;
    loading: boolean;
    sort: SearchSort;
    setSort: (sort: SearchSort) => void;
    children: ReactNode;
}) {
    const [filtersOpen, setFiltersOpen] = useState(false);
    const activeCategory = filters.category ?? '';

    return (
        <>
            <nav
                className="catalog-search-breadcrumbs"
                aria-label="Sahifa yo‘li"
            >
                <Link href="/">Bosh sahifa</Link>
                <ChevronRight size={14} aria-hidden="true" />
                <span aria-current="page">Qidiruv natijalari</span>
            </nav>
            <div className="catalog-search-layout">
                <header className="catalog-search-heading">
                    <h1>
                        {filters.q
                            ? `“${filters.q}” bo‘yicha natijalar`
                            : 'Barcha takliflar'}
                    </h1>
                    <p className="catalog-search-summary" role="status">
                        {loading && 'Natijalar yuklanmoqda…'}
                        {!loading && count !== undefined && (
                            <>
                                <strong>{count.toLocaleString('uz-UZ')}</strong>{' '}
                                ta natija topildi
                            </>
                        )}
                    </p>
                </header>
                <aside
                    className="catalog-search-sidebar"
                    aria-label="Qidiruv filtrlari"
                >
                    <button
                        type="button"
                        className="catalog-search-filters-toggle"
                        aria-expanded={filtersOpen}
                        aria-controls="catalog-search-filters"
                        onClick={() => setFiltersOpen((open) => !open)}
                    >
                        <SlidersHorizontal size={18} aria-hidden="true" />
                        Filtrlar
                        <ChevronDown size={16} aria-hidden="true" />
                    </button>
                    <div id="catalog-search-filters" data-open={filtersOpen}>
                        <CatalogFiltersForm
                            key={filterKey}
                            filters={filters}
                            kinds={kinds}
                            categories={categories}
                            apply={(nextFilters) => {
                                setFiltersOpen(false);
                                apply(nextFilters);
                            }}
                        />
                    </div>
                </aside>
                <div className="catalog-results">
                    <div
                        className="catalog-search-chips"
                        role="group"
                        aria-label="Toifa bo‘yicha filtrlash"
                    >
                        {[{ id: '', label: 'Barchasi' }, ...categories].map(
                            ({ id, label }) => (
                                <button
                                    key={id}
                                    type="button"
                                    aria-pressed={activeCategory === id}
                                    onClick={() => {
                                        if (activeCategory !== id) {
                                            apply({
                                                ...filters,
                                                category: id || undefined,
                                            });
                                        }
                                    }}
                                >
                                    {label}
                                </button>
                            ),
                        )}
                    </div>
                    <div className="catalog-search-toolbar">
                        <label>
                            <span>Bu sahifada saralash</span>
                            <select
                                value={sort}
                                onChange={(event) => {
                                    const option = sortOptions.find(
                                        ({ id }) => id === event.target.value,
                                    );
                                    if (option) setSort(option.id);
                                }}
                            >
                                {sortOptions.map(({ id, label }) => (
                                    <option key={id} value={id}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                    {children}
                </div>
            </div>
        </>
    );
}
