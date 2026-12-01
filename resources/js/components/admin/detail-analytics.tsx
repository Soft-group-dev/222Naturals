import {
    CalendarDays,
    Clock3,
    Layers3,
    Package,
    ShoppingBag,
    UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { AdminInfo } from '@/components/admin/admin-info';
import { Empty, Feedback, Pagination } from '@/components/admin/shared';
import { useMarketplaceData } from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';

type DetailView = 'time' | 'categories';
type Filters = { from: string; to: string; currency: string };
type Count = { purchases: number; visits: number };
type ReportBase = { currencies: string[] };
type TimeReport = ReportBase & {
    hours: Count[];
    weekdays: Count[];
    days: Record<string, number>;
    tracking_since: string | null;
};
type Ranked = { name: string; units: number; orders: number };
type Product = Ranked & {
    key: string;
    category: string;
    seasons: Record<Season, number>;
};
type CategoryReport = ReportBase & {
    categories: Ranked[];
    products: Page<Product>;
};
type Bucket = { label: string; value: number; key?: string };

const seasons = [
    { id: 'winter', label: 'Qish', months: 'Dekabr – fevral' },
    { id: 'spring', label: 'Bahor', months: 'Mart – may' },
    { id: 'summer', label: 'Yoz', months: 'Iyun – avgust' },
    { id: 'autumn', label: 'Kuz', months: 'Sentabr – noyabr' },
] as const;
type Season = (typeof seasons)[number]['id'];

const weekdays = [
    'Dushanba',
    'Seshanba',
    'Chorshanba',
    'Payshanba',
    'Juma',
    'Shanba',
    'Yakshanba',
];
const number = new Intl.NumberFormat('uz-UZ');
const localDate = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tashkent',
    dateStyle: 'short',
});

function dateRange(days: number) {
    const to = localDate.format(new Date());
    const from = new Date(Date.parse(to) - (days - 1) * 86_400_000)
        .toISOString()
        .slice(0, 10);
    return { from, to };
}

function shortDate(date: string) {
    return `${date.slice(8, 10)}.${date.slice(5, 7)}`;
}

function ReportFilters({
    filters,
    currencies,
    apply,
}: {
    filters: Filters;
    currencies: string[];
    apply: (value: Filters) => void;
}) {
    const [error, setError] = useState('');
    return (
        <section className="ma-card analytics-filters">
            <div className="admin-control-help">
                <div
                    className="ma-report-presets"
                    role="group"
                    aria-label="Tayyor davrlar"
                >
                    {[7, 30, 90, 365].map((days) => {
                        const dates = dateRange(days);
                        return (
                            <button
                                key={days}
                                type="button"
                                aria-pressed={
                                    filters.from === dates.from &&
                                    filters.to === dates.to
                                }
                                onClick={() => {
                                    setError('');
                                    apply({ ...filters, ...dates });
                                }}
                            >
                                {days === 365 ? '1 yil' : `${days} kun`}
                            </button>
                        );
                    })}
                </div>
                <AdminInfo
                    label="Hisobot filtrlari"
                    text="Tayyor davrlardan birini tanlang yoki sanalar va valyutani kiritib, hisobotni yangilang."
                />
            </div>
            <form
                className="analytics-filter-fields"
                key={`${filters.from}-${filters.to}-${filters.currency}`}
                onSubmit={(event) => {
                    event.preventDefault();
                    const values = new FormData(event.currentTarget);
                    const from = values.get('from');
                    const to = values.get('to');
                    const currency = values.get('currency');
                    if (
                        typeof from !== 'string' ||
                        typeof to !== 'string' ||
                        typeof currency !== 'string' ||
                        !from ||
                        !to ||
                        from > to ||
                        Date.parse(to) - Date.parse(from) > 366 * 86_400_000
                    ) {
                        setError(
                            'Sanalar tartibini tekshiring. Davr 366 kundan oshmasligi kerak.',
                        );
                        return;
                    }
                    setError('');
                    apply({
                        from,
                        to,
                        currency,
                    });
                }}
            >
                <label>
                    Boshlanish
                    <input
                        type="date"
                        name="from"
                        defaultValue={filters.from}
                        required
                    />
                </label>
                <label>
                    Tugash
                    <input
                        type="date"
                        name="to"
                        defaultValue={filters.to}
                        required
                    />
                </label>
                <label>
                    Valyuta
                    <select name="currency" defaultValue={filters.currency}>
                        {[...new Set([filters.currency, ...currencies])].map(
                            (currency) => (
                                <option key={currency}>{currency}</option>
                            ),
                        )}
                    </select>
                </label>
                <button type="submit" className="ma-button">
                    Qo‘llash
                </button>
            </form>
            <Feedback error={error || undefined} />
        </section>
    );
}

function Metric({
    label,
    help,
    value,
    icon: Icon,
    note,
}: {
    label: string;
    help: string;
    value: string;
    icon: LucideIcon;
    note: string;
}) {
    return (
        <article className="ma-card analytics-metric">
            <span className="analytics-metric-icon">
                <Icon size={19} aria-hidden="true" />
            </span>
            <div>
                <p>{label}</p>
                <strong>{value}</strong>
                <small>{note}</small>
            </div>
            <AdminInfo label={label} text={help} />
        </article>
    );
}

function ReportCard({
    title,
    help,
    description,
    chart,
    columns,
    rows,
    tools,
}: {
    title: string;
    help: string;
    description?: string;
    chart: ReactNode;
    columns: string[];
    rows: { key: string; cells: ReactNode[] }[];
    tools?: ReactNode;
}) {
    const id = useId();
    return (
        <section className="ma-card analytics-report" aria-labelledby={id}>
            <header className="analytics-report-heading">
                <div>
                    <h2>
                        <span id={id}>{title}</span>
                        <AdminInfo label={title} text={help} />
                    </h2>
                    {description && <p className="ma-muted">{description}</p>}
                </div>
                {tools}
            </header>
            <div className="analytics-report-content">
                <div className="analytics-plot">{chart}</div>
                <div
                    className="ma-detail-table analytics-table"
                    tabIndex={0}
                    aria-label={`${title} jadvali`}
                >
                    <table aria-labelledby={id}>
                        <thead>
                            <tr>
                                {columns.map((column) => (
                                    <th key={column} scope="col">
                                        {column}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length ? (
                                rows.map(({ key, cells }) => (
                                    <tr key={key}>
                                        <th scope="row">{cells[0]}</th>
                                        {cells.slice(1).map((cell, index) => (
                                            <td key={columns[index + 1]}>
                                                {cell}
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={columns.length}>
                                        Bu davrda ma’lumot yo‘q.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}

function TimeBars({
    buckets,
    color,
}: {
    buckets: Bucket[];
    color: 'brand' | 'neutral';
}) {
    const maximum = Math.max(0, ...buckets.map(({ value }) => value));
    if (!maximum) return <Empty>Bu davrda faollik qayd etilmagan.</Empty>;

    const ticks = buckets.filter(
        (_, index) =>
            index % Math.max(1, Math.ceil(buckets.length / 5)) === 0 ||
            index === buckets.length - 1,
    );
    return (
        <div
            className="analytics-time-chart"
            data-tone={color}
            aria-hidden="true"
        >
            <div className="analytics-time-axis">
                <span>{number.format(maximum)}</span>
                <span>0</span>
            </div>
            <div
                className="analytics-time-bars"
                data-dense={buckets.length > 90 || undefined}
            >
                {buckets.map(({ label, value, key }) => (
                    <div
                        key={key ?? label}
                        title={`${key ?? label} · ${number.format(value)}`}
                    >
                        <i style={{ height: `${(value / maximum) * 100}%` }} />
                    </div>
                ))}
            </div>
            <div className="analytics-time-labels">
                {ticks.map(({ label, key }) => (
                    <span key={key ?? label}>{label}</span>
                ))}
            </div>
        </div>
    );
}

function RankingBars({ buckets }: { buckets: Bucket[] }) {
    const largest = Math.max(0, ...buckets.map(({ value }) => value));
    if (!largest) return <Empty>Bu davrda sotuv qayd etilmagan.</Empty>;
    return (
        <ol className="analytics-rank-chart" aria-hidden="true">
            {buckets.map(({ label, value, key }) => (
                <li key={key ?? label}>
                    <div>
                        <span>{label}</span>
                        <strong>{number.format(value)}</strong>
                    </div>
                    <div className="analytics-rank-track">
                        <i style={{ width: `${(value / largest) * 100}%` }} />
                    </div>
                </li>
            ))}
        </ol>
    );
}

function TimeReportContent({ data }: { data: TimeReport }) {
    const hours = data.hours.map((counts, hour) => ({
        ...counts,
        label: `${String(hour).padStart(2, '0')}:00`,
    }));
    const days = Object.entries(data.days).map(([date, purchases]) => ({
        key: date,
        label: shortDate(date),
        purchases,
    }));
    const week = data.weekdays.map((counts, index) => ({
        ...counts,
        label: weekdays[index],
    }));
    const peak = (metric: keyof Count) => {
        const maximum = Math.max(0, ...hours.map((hour) => hour[metric]));
        const leaders = hours.filter((hour) => hour[metric] === maximum);
        return maximum
            ? {
                  value:
                      leaders.length === 1
                          ? leaders[0].label
                          : `${leaders.length} ta soat`,
                  note: `${number.format(maximum)} ${metric === 'visits' ? 'sessiya' : 'xarid'}`,
              }
            : { value: '—', note: 'Faollik qayd etilmagan' };
    };
    const series = (
        records: {
            key?: string;
            label: string;
            purchases: number;
            visits?: number;
        }[],
        metric: keyof Count,
    ) =>
        records.map((record) => ({
            key: record.key,
            label: record.label,
            value: record[metric] ?? 0,
        }));
    const columns = ['Soat', 'Xaridlar', 'Tashriflar'];
    const countRows = (records: typeof hours) =>
        records.map(({ label, purchases, visits }) => ({
            key: label,
            cells: [label, number.format(purchases), number.format(visits)],
        }));

    return (
        <>
            <div className="analytics-metrics">
                <Metric
                    label="Tasdiqlangan xaridlar"
                    help="Tanlangan davrda to‘lovi tasdiqlangan xaridlar jami."
                    value={number.format(
                        days.reduce((sum, day) => sum + day.purchases, 0),
                    )}
                    note="Tanlangan davrda"
                    icon={ShoppingBag}
                />
                <Metric
                    label="Eng faol xarid soati"
                    help="Toshkent vaqti bo‘yicha eng ko‘p tasdiqlangan buyurtma yaratilgan soat."
                    {...peak('purchases')}
                    icon={Clock3}
                />
                <Metric
                    label="Eng faol tashrif soati"
                    help="Toshkent vaqti bo‘yicha do‘konga eng ko‘p tashrif qayd etilgan soat."
                    {...peak('visits')}
                    icon={UsersRound}
                />
            </div>
            <p className="analytics-source-note">
                Toshkent vaqti (UTC+5). Xaridlar tasdiqlangan buyurtmaning
                yaratilgan vaqti bo‘yicha, tashriflar esa har soatda bir marta
                sanalgan do‘kon sessiyalari bo‘yicha hisoblanadi.{' '}
                {data.tracking_since
                    ? `Tashriflar ${data.tracking_since} dan qayd etilmoqda.`
                    : 'Tashriflar hali qayd etilmagan.'}
            </p>
            <ReportCard
                title="Kunlik xarid faolligi"
                help="Har bir sanada yaratilgan va to‘lovi tasdiqlangan buyurtmalar sonini ko‘rsatadi."
                chart={
                    <TimeBars
                        buckets={series(days, 'purchases')}
                        color="brand"
                    />
                }
                columns={['Sana', 'Xaridlar']}
                rows={days.toReversed().map(({ key, purchases }) => ({
                    key,
                    cells: [key, number.format(purchases)],
                }))}
            />
            <ReportCard
                title="Kunning qaysi soatida xarid qilishadi"
                help="Tanlangan davrdagi tasdiqlangan xaridlarni kunning soatlari bo‘yicha taqqoslaydi."
                chart={
                    <TimeBars
                        buckets={series(hours, 'purchases')}
                        color="brand"
                    />
                }
                columns={columns}
                rows={countRows(hours)}
            />
            <ReportCard
                title="Soatlik tashrif faolligi"
                help="Do‘kon sessiyalari qaysi soatlarda ko‘proq qayd etilganini ko‘rsatadi."
                chart={
                    <TimeBars
                        buckets={series(hours, 'visits')}
                        color="neutral"
                    />
                }
                columns={columns}
                rows={countRows(hours)}
            />
            <ReportCard
                title="Hafta kunlari bo‘yicha faollik"
                help="Xarid va tashriflarni dushanbadan yakshanbagacha taqqoslaydi."
                chart={
                    <div className="analytics-week-charts">
                        <div>
                            <h3>
                                Xaridlar
                                <AdminInfo
                                    label="Haftalik xaridlar"
                                    text="Har bir hafta kuniga to‘g‘ri keladigan tasdiqlangan xaridlar soni."
                                />
                            </h3>
                            <TimeBars
                                buckets={series(week, 'purchases')}
                                color="brand"
                            />
                        </div>
                        <div>
                            <h3>
                                Tashriflar
                                <AdminInfo
                                    label="Haftalik tashriflar"
                                    text="Har bir hafta kunida qayd etilgan do‘kon tashriflari soni."
                                />
                            </h3>
                            <TimeBars
                                buckets={series(week, 'visits')}
                                color="neutral"
                            />
                        </div>
                    </div>
                }
                columns={['Hafta kuni', 'Xaridlar', 'Tashriflar']}
                rows={countRows(week)}
            />
        </>
    );
}

function CategoriesContent({
    data,
    changePage,
}: {
    data: CategoryReport;
    changePage: (page: number) => void;
}) {
    const [chosen, setChosen] = useState('');
    const products = data.products.data;
    const product = products.find(({ key }) => key === chosen) ?? products[0];
    const seasonRows = product
        ? seasons.map(({ id, label, months }) => ({
              label,
              months,
              units: product.seasons[id],
          }))
        : [];
    const bestSeason = Math.max(0, ...seasonRows.map(({ units }) => units));
    const seasonalLeaders = seasonRows
        .filter(({ units }) => units === bestSeason)
        .map(({ label }) => label);
    const peakSeason = bestSeason ? seasonalLeaders.join(', ') : '—';
    const rank = (items: Ranked[]) =>
        items.map(({ name, units }) => ({ label: name, value: units }));

    return (
        <>
            <div className="analytics-metrics">
                <Metric
                    label="Sotilgan mahsulotlar"
                    help="Tanlangan davrda sotilgan turli mahsulotlar soni."
                    value={number.format(data.products.total)}
                    note="Tanlangan davrda"
                    icon={Package}
                />
                <Metric
                    label="Sotilgan birliklar"
                    help="Barcha kategoriyalarda sotilgan mahsulot donalarining jami."
                    value={number.format(
                        data.categories.reduce(
                            (sum, category) => sum + category.units,
                            0,
                        ),
                    )}
                    note={`${data.categories.length} ta kategoriya`}
                    icon={Layers3}
                />
                <Metric
                    label="Yetakchi kategoriya"
                    help="Tanlangan davrda eng ko‘p dona mahsulot sotilgan kategoriya."
                    value={data.categories[0]?.name ?? '—'}
                    note={
                        data.categories[0]
                            ? `${number.format(data.categories[0].units)} dona`
                            : 'Sotuv qayd etilmagan'
                    }
                    icon={ShoppingBag}
                />
            </div>
            <p className="analytics-source-note">
                Sotuvlar to‘lovi tasdiqlangan buyurtmalar asosida hisoblanadi.
                Mavsumlar tanlangan davr ichidagi sotilgan donalar bo‘yicha
                taqqoslanadi.
            </p>
            <ReportCard
                title="Eng ko‘p sotilgan kategoriyalar"
                help="Kategoriyalarni sotilgan dona soni bo‘yicha saralaydi. Jadvalda buyurtmalar soni ham ko‘rsatiladi."
                description="Grafikda dastlabki 10 ta kategoriya"
                chart={
                    <RankingBars buckets={rank(data.categories.slice(0, 10))} />
                }
                columns={['Kategoriya', 'Sotilgan dona', 'Buyurtmalar']}
                rows={data.categories.map(({ name, units, orders }) => ({
                    key: name,
                    cells: [name, number.format(units), number.format(orders)],
                }))}
            />
            <ReportCard
                title="Eng yaxshi sotilgan mahsulotlar"
                help="Mahsulotlarni sotilgan dona soni bo‘yicha saralaydi va qaysi kategoriyaga tegishli ekanini ko‘rsatadi."
                chart={
                    <RankingBars
                        buckets={products.map(
                            ({ key, name, category, units }) => ({
                                label: `${name} · ${category}`,
                                value: units,
                                key,
                            }),
                        )}
                    />
                }
                columns={[
                    'Mahsulot',
                    'Kategoriya',
                    'Sotilgan dona',
                    'Buyurtmalar',
                ]}
                rows={products.map(
                    ({ key, name, category, units, orders }) => ({
                        key,
                        cells: [
                            name,
                            category,
                            number.format(units),
                            number.format(orders),
                        ],
                    }),
                )}
            />
            <Pagination data={data.products} change={changePage} showHelp />
            <ReportCard
                title="Mahsulotning mavsumiy faolligi"
                help="Tanlangan mahsulotdan har bir mavsumda qancha dona sotilganini taqqoslaydi."
                description={
                    product ? `Eng faol mavsum · ${peakSeason}` : undefined
                }
                tools={
                    product && (
                        <label>
                            Mahsulot
                            <select
                                value={product.key}
                                onChange={(event) =>
                                    setChosen(event.target.value)
                                }
                            >
                                {products.map(({ key, name, category }) => (
                                    <option value={key} key={key}>
                                        {name} · {category}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )
                }
                chart={
                    <RankingBars
                        buckets={seasonRows.map(({ label, units }) => ({
                            label,
                            value: units,
                        }))}
                    />
                }
                columns={['Mavsum', 'Oylar', 'Sotilgan dona']}
                rows={seasonRows.map(({ label, months, units }) => ({
                    key: label,
                    cells: [label, months, number.format(units)],
                }))}
            />
        </>
    );
}

export function DetailAnalytics({
    view,
    title,
    help,
}: {
    view: DetailView;
    title: string;
    help: string;
}) {
    const [filters, setFilters] = useState<Filters>(() => ({
        ...dateRange(view === 'time' ? 30 : 365),
        currency: 'UZS',
    }));
    const [page, setPage] = useState(1);
    const request = useMarketplaceData<TimeReport | CategoryReport>(
        `/api/admin/analytics?${new URLSearchParams({ ...filters, view, product_page: String(page) })}`,
    );

    return (
        <>
            <header className="admin-page-heading analytics-page-heading">
                <div>
                    <h1>
                        {title}
                        <AdminInfo label={title} text={help} />
                    </h1>
                    <p>
                        {view === 'time'
                            ? 'Xarid va tashriflar qaysi paytda faollashishini kuzating.'
                            : 'Kategoriyalar, yetakchi mahsulotlar va ularning mavsumiy sotuvlari.'}
                    </p>
                </div>
                <span className="analytics-date">
                    <CalendarDays size={17} aria-hidden="true" />
                    {filters.from} – {filters.to}
                </span>
            </header>
            <ReportFilters
                filters={filters}
                currencies={request.data?.currencies ?? []}
                apply={(value) => {
                    setFilters(value);
                    setPage(1);
                }}
            />
            <Feedback {...request} />
            {request.data &&
                ('hours' in request.data ? (
                    <TimeReportContent data={request.data} />
                ) : (
                    <CategoriesContent
                        data={request.data}
                        changePage={setPage}
                    />
                ))}
        </>
    );
}
