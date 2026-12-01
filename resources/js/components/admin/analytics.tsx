import { Link } from '@inertiajs/react';
import {
    Activity,
    CalendarDays,
    CircleDollarSign,
    Download,
    Maximize2,
    PackageCheck,
    RefreshCw,
    Settings,
    ShoppingBag,
    Users,
} from 'lucide-react';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { AdminInfo } from '@/components/admin/admin-info';
import { Empty, Feedback, Status } from '@/components/admin/shared';
import { AdminTasks } from '@/components/admin/tasks';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    marketplaceMoney,
    marketplaceStatuses,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import { adminHref } from '@/lib/marketplace-navigation';
import type { AdminAccess } from '@/lib/marketplace-navigation';

type Point = {
    date: string;
    gmv: string;
    revenue: string;
    buyers: number;
    suppliers: number;
};
type Report = {
    currency: string;
    currencies: string[];
    summary: {
        gmv: string;
        revenue: string;
        orders: number;
        new_users: number;
    };
    trend: Point[];
    recent_orders: {
        order_code: string;
        customer: string | null;
        total_amount: string;
        status: string | null;
        created_at: string;
    }[];
    statuses: { status: string; count: number; percent: number }[];
    categories: { name: string; units: number }[];
    suppliers: { id: number; name: string; orders: number; gmv: string }[];
};

const colors = [
    'var(--panel-chart-line)',
    'var(--panel-chart-secondary)',
    'color-mix(in srgb, var(--panel-chart-line) 56%, var(--ma-paper))',
    'color-mix(in srgb, var(--panel-chart-secondary) 55%, var(--ma-paper))',
    'color-mix(in srgb, var(--panel-chart-line) 28%, var(--ma-paper))',
    'color-mix(in srgb, var(--panel-chart-secondary) 28%, var(--ma-paper))',
    'color-mix(in srgb, var(--panel-chart-line) 70%, var(--panel-chart-secondary))',
    'color-mix(in srgb, var(--panel-chart-line) 13%, var(--ma-paper))',
];
const numbers = new Intl.NumberFormat('uz-UZ');
const amounts = new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 4 });
const orderDate = new Intl.DateTimeFormat('uz-UZ', {
    dateStyle: 'medium',
    timeZone: 'Asia/Tashkent',
});
const compact = new Intl.NumberFormat('uz-UZ', {
    notation: 'compact',
    maximumFractionDigits: 1,
});

function chartName(date: string) {
    return date.length === 10
        ? date.slice(8) + '.' + date.slice(5, 7)
        : date.slice(5) + '.' + date.slice(0, 4);
}

function SparkChart({
    points,
    metric,
    currency,
}: {
    points: Point[];
    metric: 'gmv' | 'revenue';
    currency: string;
}) {
    const [focus, setFocus] = useState<number | null>(null);
    const gradient = useId();
    const color =
        metric === 'gmv'
            ? 'var(--panel-chart-line)'
            : 'var(--panel-chart-secondary)';
    const width = 610;
    const left = 54;
    const right = 17;
    const bottom = 168;
    const top = 16;
    const count = Math.max(points.length - 1, 1);
    const max = Math.max(1, ...points.map((point) => Number(point[metric])));
    const plot = points.map((point, index) => ({
        x: left + ((width - left - right) * index) / count,
        y: bottom - ((bottom - top) * Number(point[metric])) / max,
    }));
    const path = plot
        .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`)
        .join(' ');
    const active = focus === null ? undefined : plot[focus];
    const ticks = [
        ...new Set([
            0,
            Math.round(count / 4),
            Math.round(count / 2),
            Math.round((3 * count) / 4),
            points.length - 1,
        ]),
    ];

    return (
        <div className="ma-chart">
            <svg
                viewBox={`0 0 ${width} 198`}
                aria-label={
                    metric === 'gmv'
                        ? 'Savdo aylanmasi grafigi'
                        : 'Komissiya daromadi grafigi'
                }
                role="img"
                onPointerLeave={() => setFocus(null)}
            >
                <defs>
                    <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity=".24" />
                        <stop
                            offset="100%"
                            stopColor={color}
                            stopOpacity=".03"
                        />
                    </linearGradient>
                </defs>
                {[0, 1, 2, 3, 4].map((tick) => {
                    const y = bottom - ((bottom - top) * tick) / 4;
                    return (
                        <g key={tick}>
                            <line
                                x1={left}
                                x2={width - right}
                                y1={y}
                                y2={y}
                                className="ma-gridline"
                            />
                            <text x={left - 8} y={y + 4} textAnchor="end">
                                {compact.format((max * tick) / 4)}
                            </text>
                        </g>
                    );
                })}
                {plot.length > 0 && (
                    <path
                        d={`${path} L ${plot.at(-1)?.x} ${bottom} L ${left} ${bottom} Z`}
                        fill={`url(#${gradient})`}
                    />
                )}
                {path && (
                    <path
                        d={path}
                        fill="none"
                        stroke={color}
                        strokeWidth="2.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                )}
                {plot.length === 1 && (
                    <circle cx={plot[0].x} cy={plot[0].y} r="4" fill={color} />
                )}
                {ticks
                    .filter((index) => points[index])
                    .map((index) => (
                        <text
                            key={index}
                            x={plot[index].x}
                            y="190"
                            textAnchor={
                                index === 0
                                    ? 'start'
                                    : index === points.length - 1
                                      ? 'end'
                                      : 'middle'
                            }
                        >
                            {chartName(points[index].date)}
                        </text>
                    ))}
                {active && (
                    <g>
                        <line
                            x1={active.x}
                            x2={active.x}
                            y1={top}
                            y2={bottom}
                            stroke="var(--ma-muted)"
                            strokeDasharray="3 4"
                        />
                        <circle
                            cx={active.x}
                            cy={active.y}
                            r="5"
                            fill={color}
                            stroke="var(--ma-paper)"
                            strokeWidth="2"
                        />
                    </g>
                )}
                {plot.map(({ x }, index) => (
                    <rect
                        key={points[index].date}
                        x={x - (width - left - right) / count / 2}
                        y={top}
                        width={(width - left - right) / count}
                        height={bottom - top}
                        fill="transparent"
                        onPointerEnter={() => setFocus(index)}
                    >
                        <title>
                            {points[index].date} ·{' '}
                            {marketplaceMoney(points[index][metric], currency)}
                        </title>
                    </rect>
                ))}
            </svg>
            <div className="ma-chart-caption">
                {focus !== null && points[focus]
                    ? `${points[focus].date} · ${marketplaceMoney(points[focus][metric], currency)}`
                    : ' '}
            </div>
        </div>
    );
}

function Acquisition({ points }: { points: Point[] }) {
    const max = Math.max(
        1,
        ...points.flatMap(({ buyers, suppliers }) => [buyers, suppliers]),
    );
    return (
        <>
            <div className="ma-legend">
                <span>
                    <i style={{ background: colors[0] }} />
                    Xaridorlar
                </span>
                <span>
                    <i style={{ background: colors[1] }} />
                    Sotuvchilar
                </span>
            </div>
            <div
                className="ma-bars"
                aria-label="Ro‘yxatdan o‘tgan xaridorlar va sotuvchilar"
            >
                {points.map((point) => (
                    <div
                        key={point.date}
                        title={`${point.date} · ${point.buyers} xaridor, ${point.suppliers} sotuvchi`}
                    >
                        <i
                            style={{
                                height: `${(point.buyers / max) * 100}%`,
                                background: colors[0],
                            }}
                        />
                        <i
                            style={{
                                height: `${(point.suppliers / max) * 100}%`,
                                background: colors[1],
                            }}
                        />
                    </div>
                ))}
            </div>
            <div className="ma-bar-axis">
                <span>{points[0] && chartName(points[0].date)}</span>
                <span>{points.at(-1) && chartName(points.at(-1)!.date)}</span>
            </div>
        </>
    );
}

function Distribution({
    statuses,
    total,
}: {
    statuses: Report['statuses'];
    total: number;
}) {
    let start = 0;
    const segments = statuses.map((entry, index) => {
        const end = start + (entry.count / total) * 100;
        const segment = `${colors[index % colors.length]} ${start}% ${end}%`;
        start = end;
        return segment;
    });

    return (
        <div className="ma-distribution">
            <div
                className="ma-donut"
                style={{
                    background: segments.length
                        ? `conic-gradient(${segments.join(', ')})`
                        : 'var(--ma-border)',
                }}
            >
                <div>
                    <strong>{numbers.format(total)}</strong>
                    <span>Buyurtma</span>
                </div>
            </div>
            {statuses.length ? (
                <ul className="ma-status-legend">
                    {statuses.map((entry, index) => (
                        <li key={entry.status}>
                            <i
                                style={{
                                    background: colors[index % colors.length],
                                }}
                            />
                            <span>
                                {marketplaceStatuses[entry.status] ??
                                    entry.status}
                            </span>
                            <strong>{entry.percent}%</strong>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="ma-muted">Tanlangan davrda buyurtmalar yo‘q.</p>
            )}
        </div>
    );
}

type Filters = {
    from: string;
    to: string;
    period: 'day' | 'month';
    currency: string;
};

const presets = [
    { days: 7, label: '7 kun', period: 'day' },
    { days: 30, label: '30 kun', period: 'day' },
    { days: 90, label: '90 kun', period: 'day' },
    { days: 365, label: '1 yil', period: 'month' },
] as const;

const charts = [
    {
        id: 'gmv',
        title: 'Savdo aylanmasi',
        description:
            'Eskrouda tasdiqlangan savdo summasining kunlik yoki oylik o‘zgarishini ko‘rsatadi.',
    },
    {
        id: 'acquisition',
        title: 'Foydalanuvchilar o‘sishi',
        description:
            'Davr davomida ro‘yxatdan o‘tgan yangi xaridorlar va sotuvchilar sonini taqqoslaydi.',
    },
    {
        id: 'orders',
        title: 'Buyurtma holatlari',
        description:
            'Buyurtmalar qaysi holatda ekanini son va foiz hisobida ko‘rsatadi.',
    },
    {
        id: 'revenue',
        title: 'Sof komissiya daromadi',
        description:
            'Yakunlangan eskrou hisob-kitoblaridan platformaga tushgan sof komissiyani ko‘rsatadi.',
    },
    {
        id: 'categories',
        title: 'Eng ko‘p sotilgan kategoriyalar',
        description:
            'Kategoriyalarni sotilgan mahsulot donalari soni bo‘yicha taqqoslaydi.',
    },
    {
        id: 'suppliers',
        title: 'Yetakchi sotuvchilar',
        description:
            'Sotuvchilarni eskrouda tasdiqlangan savdo summasi bo‘yicha tartiblaydi.',
    },
] as const;

type Chart = (typeof charts)[number];

function utcDate(offset: number) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
}

function ranking(report: Report, metric: 'categories' | 'suppliers') {
    if (metric === 'categories') {
        return report.categories.map((row) => ({
            key: row.name,
            name: row.name,
            value: row.units,
            display: `${numbers.format(row.units)} dona`,
        }));
    }

    return report.suppliers.map((row) => ({
        key: String(row.id),
        name: row.name,
        value: Number(row.gmv),
        display: marketplaceMoney(row.gmv, report.currency),
    }));
}

function ChartPlot({ chart, report }: { chart: Chart; report: Report }) {
    switch (chart.id) {
        case 'gmv':
        case 'revenue':
            return (
                <SparkChart
                    points={report.trend}
                    metric={chart.id}
                    currency={report.currency}
                />
            );
        case 'acquisition':
            return <Acquisition points={report.trend} />;
        case 'orders':
            return (
                <Distribution
                    statuses={report.statuses}
                    total={report.summary.orders}
                />
            );
        case 'categories':
        case 'suppliers': {
            const rows = ranking(report, chart.id);
            if (rows.length === 0) {
                return <Empty>Hisobot davrida sotuvlar yo‘q.</Empty>;
            }

            const largest = Math.max(1, ...rows.map(({ value }) => value));
            return (
                <ol className="ma-rank-bars">
                    {rows.map(({ key, name, value, display }) => (
                        <li key={key}>
                            <div>
                                <span>{name}</span>
                                <strong>{display}</strong>
                            </div>
                            <span className="ma-rank-track" aria-hidden="true">
                                <span
                                    style={{
                                        width: `${(value / largest) * 100}%`,
                                    }}
                                />
                            </span>
                        </li>
                    ))}
                </ol>
            );
        }
    }
}

function exactMoney(value: string, currency: string) {
    const [whole, fraction = ''] = value.split('.');
    const format = new Intl.NumberFormat('uz-UZ', {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        minimumFractionDigits: 4,
        maximumFractionDigits: 4,
    });
    return format
        .formatToParts(BigInt(whole))
        .map((part) =>
            part.type === 'fraction' ? fraction.padEnd(4, '0') : part.value,
        )
        .join('');
}

type DetailRow = { key: string; label: string; values: string[] };

function detailRows(
    chart: Chart,
    report: Report,
): { labels: string[]; rows: DetailRow[] } {
    switch (chart.id) {
        case 'gmv':
        case 'revenue': {
            const metric = chart.id;
            return {
                labels: ['Davr', 'Summa'],
                rows: [...report.trend].reverse().map((row) => ({
                    key: row.date,
                    label: row.date,
                    values: [exactMoney(row[metric], report.currency)],
                })),
            };
        }
        case 'acquisition':
            return {
                labels: ['Davr', 'Xaridorlar', 'Sotuvchilar'],
                rows: [...report.trend].reverse().map((row) => ({
                    key: row.date,
                    label: row.date,
                    values: [
                        numbers.format(row.buyers),
                        numbers.format(row.suppliers),
                    ],
                })),
            };
        case 'orders':
            return {
                labels: ['Holat', 'Buyurtmalar', 'Ulushi'],
                rows: report.statuses.map((row) => ({
                    key: row.status,
                    label: marketplaceStatuses[row.status] ?? row.status,
                    values: [
                        numbers.format(row.count),
                        `${numbers.format(row.percent)}%`,
                    ],
                })),
            };
        case 'categories':
            return {
                labels: ['Kategoriya', 'Sotilgan dona'],
                rows: report.categories.map((row) => ({
                    key: row.name,
                    label: row.name,
                    values: [numbers.format(row.units)],
                })),
            };
        case 'suppliers':
            return {
                labels: ['Sotuvchi', 'Buyurtmalar', 'Savdo aylanmasi'],
                rows: report.suppliers.map((row) => ({
                    key: String(row.id),
                    label: row.name,
                    values: [
                        numbers.format(row.orders),
                        exactMoney(row.gmv, report.currency),
                    ],
                })),
            };
    }
}

function Breakdown({ chart, report }: { chart: Chart; report: Report }) {
    const { labels, rows } = detailRows(chart, report);

    if (rows.length === 0) {
        return <Empty>Tanlangan davr uchun ma’lumot yo‘q.</Empty>;
    }

    return (
        <div className="ma-detail-table">
            <table>
                <caption className="sr-only">{chart.title} qiymatlari</caption>
                <thead>
                    <tr>
                        {labels.map((label) => (
                            <th key={label} scope="col">
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({ key, label, values }) => (
                        <tr key={key}>
                            <th scope="row">{label}</th>
                            {values.map((value, index) => (
                                <td key={labels[index + 1]}>{value}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function ChartCard({
    chart,
    report,
    filters,
    actions,
}: {
    chart: Chart;
    report: Report;
    filters: Filters;
    actions?: ReactNode;
}) {
    return (
        <Dialog>
            <section className="ma-card ma-chart-card" data-chart={chart.id}>
                <header>
                    <div>
                        <h2>
                            {chart.title}
                            <AdminInfo
                                label={chart.title}
                                text={chart.description}
                            />
                        </h2>
                    </div>
                    <div className="metis-chart-tools">
                        {actions}
                        <DialogTrigger asChild>
                            <button
                                type="button"
                                className="ma-chart-open"
                                aria-label={`${chart.title} tafsilotlari`}
                            >
                                <Maximize2 size={16} aria-hidden="true" />
                            </button>
                        </DialogTrigger>
                    </div>
                </header>
                <ChartPlot chart={chart} report={report} />
                <details className="analytics-table-toggle">
                    <summary>Jadval</summary>
                    <Breakdown chart={chart} report={report} />
                </details>
            </section>
            <DialogContent className="ma-shell ma-modal gap-0 p-0 sm:max-w-4xl">
                <header className="ma-modal-header">
                    <DialogTitle>{chart.title}</DialogTitle>
                    <DialogDescription>
                        {filters.from} – {filters.to} ·{' '}
                        {filters.period === 'day' ? 'Kunlik' : 'Oylik'}
                        {chart.id !== 'acquisition' && ` · ${report.currency}`}
                        {' · '}
                        {chart.description}
                    </DialogDescription>
                </header>
                <div className="ma-modal-body">
                    <ChartPlot chart={chart} report={report} />
                    <Breakdown chart={chart} report={report} />
                </div>
            </DialogContent>
        </Dialog>
    );
}

function DateRangeForm({
    filters,
    apply,
}: {
    filters: Filters;
    apply: (filters: Filters) => void;
}) {
    const [message, setMessage] = useState('');
    return (
        <form
            className="ma-form ma-modal-body"
            onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                const from = values.get('from');
                const to = values.get('to');

                if (
                    typeof from !== 'string' ||
                    typeof to !== 'string' ||
                    !from ||
                    !to ||
                    from > to ||
                    Date.parse(to) - Date.parse(from) > 366 * 86_400_000
                ) {
                    setMessage(
                        'Tugash sanasi boshlanish sanasidan oldin bo‘lmasligi va davr 366 kundan oshmasligi kerak.',
                    );
                    return;
                }

                apply({
                    ...filters,
                    from,
                    to,
                    period: values.get('period') === 'month' ? 'month' : 'day',
                });
            }}
        >
            <div className="ma-inline-form">
                <label>
                    Boshlanish
                    <input
                        required
                        type="date"
                        name="from"
                        defaultValue={filters.from}
                    />
                </label>
                <label>
                    Tugash
                    <input
                        required
                        type="date"
                        name="to"
                        defaultValue={filters.to}
                    />
                </label>
                <label>
                    Davriylik
                    <select name="period" defaultValue={filters.period}>
                        <option value="day">Kunlik</option>
                        <option value="month">Oylik</option>
                    </select>
                </label>
            </div>
            <Feedback error={message || undefined} />
            <button className="ma-button" type="submit">
                Qo‘llash
            </button>
        </form>
    );
}

function downloadTrend(report: Report, filters: Filters) {
    const rows = [
        'Davr,Valyuta,Savdo aylanmasi,Sof komissiya,Xaridorlar,Sotuvchilar',
        ...report.trend.map(({ date, gmv, revenue, buyers, suppliers }) =>
            [date, report.currency, gmv, revenue, buyers, suppliers].join(','),
        ),
    ];
    const file = new Blob([rows.join('\r\n')], {
        type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `savdo-${filters.from}-${filters.to}-${report.currency}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RecentOrders({
    orders,
    currency,
}: {
    orders: Report['recent_orders'];
    currency: string;
}) {
    return (
        <section className="ma-card metis-recent-orders">
            <h2>
                Oxirgi buyurtmalar
                <AdminInfo
                    label="Oxirgi buyurtmalar"
                    text="Tanlangan davr va valyutadagi so‘nggi buyurtmalarning kodi, xaridori, summasi va holatini ko‘rsatadi."
                />
            </h2>
            {orders.length ? (
                <div className="ma-detail-table">
                    <table>
                        <thead>
                            <tr>
                                <th scope="col">Buyurtma</th>
                                <th scope="col">Xaridor</th>
                                <th scope="col">Summa</th>
                                <th scope="col">Holat</th>
                                <th scope="col">Sana</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map((order) => (
                                <tr key={order.order_code}>
                                    <th scope="row">{order.order_code}</th>
                                    <td>{order.customer || '—'}</td>
                                    <td>
                                        {marketplaceMoney(
                                            order.total_amount,
                                            currency,
                                        )}
                                    </td>
                                    <td>
                                        {order.status ? (
                                            <Status value={order.status} />
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                    <td>
                                        {orderDate.format(
                                            new Date(order.created_at),
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <Empty>Bu davrda buyurtmalar yo‘q.</Empty>
            )}
        </section>
    );
}

export default function Analytics({
    access,
    heading,
}: {
    access: AdminAccess;
    heading: ReactNode;
}) {
    const [filters, setFilters] = useState<Filters>(() => ({
        from: utcDate(-6),
        to: utcDate(0),
        currency: 'UZS',
        period: 'day',
    }));
    const [rangeOpen, setRangeOpen] = useState(false);
    const { data, error, loading, reload } = useMarketplaceData<Report>(
        `/api/admin/analytics?${new URLSearchParams(filters)}`,
    );
    const currencies = [
        ...new Set([filters.currency, ...(data?.currencies ?? ['UZS'])]),
    ];
    const today = utcDate(0);
    const chartPeriods = (
        <div className="admin-control-help">
            <div
                className="ma-report-presets"
                role="group"
                aria-label="Hisobot davri"
            >
                {presets.map(({ days, label, period }) => {
                    const from = utcDate(1 - days);
                    return (
                        <button
                            key={days}
                            type="button"
                            aria-pressed={
                                filters.from === from &&
                                filters.to === today &&
                                filters.period === period
                            }
                            onClick={() =>
                                setFilters({
                                    ...filters,
                                    from,
                                    to: today,
                                    period,
                                })
                            }
                        >
                            {label}
                        </button>
                    );
                })}
            </div>
            <AdminInfo
                label="Hisobot davri"
                text="Analitika davrini tez tanlang. Tanlangan davr ko‘rsatkichlar, grafiklar va jadvallarga qo‘llanadi."
            />
        </div>
    );

    return (
        <>
            <header className="admin-page-heading">
                {heading}
                <div className="ma-report-options metis-report-tools">
                    {access.products && (
                        <Link
                            href={adminHref('products')}
                            className="ma-button"
                        >
                            <PackageCheck size={16} aria-hidden="true" />{' '}
                            Moderatsiya
                        </Link>
                    )}
                    <button
                        type="button"
                        className="ma-button ma-quiet metis-icon-button"
                        aria-label="Hisobotni yangilash"
                        title="Hisobotni yangilash"
                        onClick={reload}
                        disabled={loading}
                    >
                        <RefreshCw size={17} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className="ma-button ma-quiet metis-icon-button"
                        aria-label="CSV yuklash"
                        title="CSV yuklash"
                        disabled={!data}
                        onClick={() => data && downloadTrend(data, filters)}
                    >
                        <Download size={16} aria-hidden="true" />
                    </button>
                    <Link
                        href="/settings/profile"
                        className="ma-button ma-quiet metis-icon-button"
                        aria-label="Profil sozlamalari"
                        title="Profil sozlamalari"
                    >
                        <Settings size={17} aria-hidden="true" />
                    </Link>
                    <select
                        aria-label="Hisobot valyutasi"
                        value={filters.currency}
                        onChange={(event) =>
                            setFilters({
                                ...filters,
                                currency: event.target.value,
                            })
                        }
                    >
                        {currencies.map((currency) => (
                            <option key={currency}>{currency}</option>
                        ))}
                    </select>
                    <Dialog open={rangeOpen} onOpenChange={setRangeOpen}>
                        <DialogTrigger asChild>
                            <button
                                type="button"
                                className="ma-button ma-quiet ma-range-button"
                            >
                                <CalendarDays size={17} aria-hidden="true" />{' '}
                                Sana oralig‘i
                            </button>
                        </DialogTrigger>
                        <DialogContent className="ma-shell ma-modal gap-0 p-0 sm:max-w-xl">
                            <header className="ma-modal-header">
                                <DialogTitle>Sana oralig‘i</DialogTitle>
                                <DialogDescription>
                                    Grafiklar uchun davr va davriylikni tanlang.
                                </DialogDescription>
                            </header>
                            <DateRangeForm
                                filters={filters}
                                apply={(updated) => {
                                    setFilters(updated);
                                    setRangeOpen(false);
                                }}
                            />
                        </DialogContent>
                    </Dialog>
                    <AdminInfo
                        label="Hisobot boshqaruvi"
                        text="Valyuta va sana oralig‘ini tanlang, ma’lumotlarni yangilang yoki davr trendini CSV faylga yuklab oling."
                    />
                </div>
            </header>
            <Feedback error={error} loading={loading} />
            {data && (
                <>
                    <div className="ma-kpis">
                        {[
                            {
                                name: 'Yangi foydalanuvchilar',
                                help: 'Tanlangan davrda ro‘yxatdan o‘tgan xaridorlar va sotuvchilar jami.',
                                value: numbers.format(data.summary.new_users),
                                icon: Users,
                            },
                            {
                                name: `Sof komissiya · ${data.currency}`,
                                help: 'Tanlangan davrda yakunlangan eskrou hisob-kitoblaridan tushgan sof komissiya summasi.',
                                value: amounts.format(
                                    Number(data.summary.revenue),
                                ),
                                icon: CircleDollarSign,
                            },
                            {
                                name: 'Buyurtmalar',
                                help: 'Tanlangan davr va valyutadagi buyurtmalar soni.',
                                value: numbers.format(data.summary.orders),
                                icon: ShoppingBag,
                            },
                            {
                                name: `Savdo aylanmasi · ${data.currency}`,
                                help: 'Tanlangan davrda eskrouga qabul qilingan buyurtmalar summasi.',
                                value: amounts.format(Number(data.summary.gmv)),
                                icon: Activity,
                            },
                        ].map(({ name, value, help, icon: Icon }) => (
                            <section className="ma-card ma-kpi" key={name}>
                                <div className="ma-kpi-icon">
                                    <Icon size={19} />
                                </div>
                                <p>{name}</p>
                                <strong>{value}</strong>
                                <AdminInfo label={name} text={help} />
                            </section>
                        ))}
                    </div>
                    <div className="ma-chart-grid">
                        <ChartCard
                            chart={charts[0]}
                            report={data}
                            filters={filters}
                            actions={chartPeriods}
                        />
                        <AdminTasks access={access} />
                        {charts.slice(1, 3).map((chart) => (
                            <ChartCard
                                key={chart.id}
                                chart={chart}
                                report={data}
                                filters={filters}
                            />
                        ))}
                        <RecentOrders
                            orders={data.recent_orders}
                            currency={data.currency}
                        />
                        {charts.slice(3).map((chart) => (
                            <ChartCard
                                key={chart.id}
                                chart={chart}
                                report={data}
                                filters={filters}
                            />
                        ))}
                    </div>
                </>
            )}
        </>
    );
}
