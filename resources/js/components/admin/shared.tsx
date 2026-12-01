import { ChevronRight, FileText, Inbox, LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { AdminInfo } from '@/components/admin/admin-info';
import type { Page } from '@/lib/marketplace-api';
import { marketplaceStatuses } from '@/lib/marketplace-api';

export type DocumentItem = { index: number; name: string };

export function Status({ value }: { value: string }) {
    return (
        <span className={`ma-status ma-status-${value}`}>
            {marketplaceStatuses[value] ?? value}
        </span>
    );
}

export function Feedback({
    error,
    loading,
    notice,
}: {
    error?: string;
    loading?: boolean;
    notice?: { success: boolean; text: string };
}) {
    if (error)
        return (
            <p className="ma-feedback ma-error" role="alert">
                {error}
            </p>
        );
    if (notice)
        return (
            <p
                className={`ma-feedback ${notice.success ? '' : 'ma-error'}`}
                role={notice.success ? 'status' : 'alert'}
            >
                {notice.text}
            </p>
        );
    if (loading)
        return (
            <p className="ma-feedback" role="status">
                <LoaderCircle
                    size={17}
                    className="animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
                Yuklanmoqda…
            </p>
        );
    return null;
}

export function Empty({ children }: { children: string }) {
    return (
        <div className="ma-empty">
            <span className="ma-kpi-icon">
                <Inbox size={20} aria-hidden="true" />
            </span>
            <p>{children}</p>
        </div>
    );
}

export function RecordWorkspace<T extends { id: number }>({
    data,
    empty,
    help,
    identify,
    children,
}: {
    data?: Page<T>;
    empty: string;
    help?: string;
    identify: (item: T) => {
        title: string;
        description?: string;
        badge?: ReactNode;
    };
    children: (item: T) => ReactNode;
}) {
    const [selectedId, setSelectedId] = useState<number>();
    const detailId = useId();
    const selected =
        data?.data.find(({ id }) => id === selectedId) ?? data?.data[0];

    if (!data) return null;
    if (!selected) return <Empty>{empty}</Empty>;

    return (
        <div className="panel-records">
            <aside className="ma-card panel-record-list" aria-label="Yozuvlar">
                <div className="panel-record-list-header">
                    <h2>
                        Yozuvlar
                        {help && <AdminInfo label="Yozuvlar" text={help} />}
                    </h2>
                    <span>{data.total}</span>
                </div>
                <ul>
                    {data.data.map((item) => {
                        const { title, description, badge } = identify(item);
                        return (
                            <li key={item.id}>
                                <button
                                    type="button"
                                    aria-pressed={item.id === selected.id}
                                    aria-controls={detailId}
                                    onClick={() => setSelectedId(item.id)}
                                >
                                    <span>
                                        <strong>{title}</strong>
                                        {description && (
                                            <small>{description}</small>
                                        )}
                                        {badge}
                                    </span>
                                    <ChevronRight
                                        size={17}
                                        aria-hidden="true"
                                    />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </aside>
            <div
                className="panel-record-detail"
                id={detailId}
                key={selected.id}
            >
                {children(selected)}
            </div>
        </div>
    );
}

export function Pagination({
    data,
    change,
    showHelp,
}: {
    data: Page<unknown>;
    change: (page: number) => void;
    showHelp?: boolean;
}) {
    if (data.last_page < 2) return null;
    return (
        <div className="ma-pagination">
            <button
                type="button"
                className="ma-button ma-quiet"
                disabled={data.current_page <= 1}
                onClick={() => change(data.current_page - 1)}
            >
                Oldingi
            </button>
            <span>
                {data.current_page} / {data.last_page}
            </span>
            <button
                type="button"
                className="ma-button ma-quiet"
                disabled={data.current_page >= data.last_page}
                onClick={() => change(data.current_page + 1)}
            >
                Keyingi
            </button>
            {showHelp && (
                <AdminInfo
                    label="Sahifalar"
                    text="Ro‘yxatning oldingi yoki keyingi sahifasiga o‘ting. O‘rtada joriy sahifa va jami sahifalar soni ko‘rsatiladi."
                />
            )}
        </div>
    );
}

export function Documents({
    files,
    url,
    help,
}: {
    files: DocumentItem[];
    url: string;
    help?: string;
}) {
    if (files.length === 0) return null;
    return (
        <>
            {help && (
                <div className="admin-component-label">
                    Biriktirilgan hujjatlar{' '}
                    <AdminInfo label="Biriktirilgan hujjatlar" text={help} />
                </div>
            )}
            <ul className="ma-documents">
                {files.map((file) => (
                    <li key={file.index}>
                        <a href={`${url}/${file.index}`}>
                            <FileText size={16} />
                            {file.name}
                        </a>
                    </li>
                ))}
            </ul>
        </>
    );
}
