import { router, usePage } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { AdminInfo } from '@/components/admin/admin-info';
import {
    Empty,
    Feedback,
    Pagination,
    RecordWorkspace,
} from '@/components/admin/shared';
import {
    marketplaceApi,
    useMarketplaceAction,
    useMarketplaceData,
} from '@/lib/marketplace-api';
import type { Page } from '@/lib/marketplace-api';
import { roleLabels } from '@/lib/marketplace-navigation';

type CommissionRule = {
    id: number;
    scope_key: string;
    category: string | null;
    vendor_id: number | null;
    basis_points: number;
    vendor?: { id: number; company_name: string } | null;
};
type CommissionSettings = {
    default_basis_points: number;
    rules: CommissionRule[];
    categories: string[];
    vendors: { id: number; company_name: string }[];
};
const roleNames = ['super_admin', 'admin', 'supplier'] as const;
type Account = {
    id: number;
    name: string;
    email: string;
    blocked_at: string | null;
    roles: { name: string }[];
};

export function SiteSettingsForm() {
    const { siteProfile } = usePage().props;
    const { busy, notice, run } = useMarketplaceAction();

    return (
        <form
            key={JSON.stringify(siteProfile)}
            className="ma-card ma-form"
            onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                void run(async () => {
                    await marketplaceApi('/api/admin/site-settings', {
                        method: 'PUT',
                        body: Object.fromEntries(values),
                    });
                    router.reload({ only: ['name', 'siteProfile'] });
                }, 'Sayt sozlamalari saqlandi.');
            }}
        >
            <h2>
                Do‘kon ma’lumotlari
                <AdminInfo
                    label="Do‘kon ma’lumotlari"
                    text="Do‘konda chiqadigan nom, tavsif, aloqa ma’lumotlari va ijtimoiy tarmoq havolalarini yangilang."
                />
            </h2>
            <label>
                Sayt nomi
                <input
                    name="name"
                    required
                    maxLength={60}
                    defaultValue={siteProfile.name}
                />
            </label>
            <label>
                Sayt tavsifi
                <textarea
                    name="description"
                    rows={3}
                    maxLength={500}
                    defaultValue={siteProfile.description ?? ''}
                />
            </label>
            <div className="ma-inline-form">
                <label className="ma-grow">
                    Aloqa telefoni
                    <input
                        name="contact_phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={32}
                        defaultValue={siteProfile.contact_phone ?? ''}
                    />
                </label>
                <label className="ma-grow">
                    Aloqa e-pochtasi
                    <input
                        name="contact_email"
                        type="email"
                        autoComplete="email"
                        maxLength={255}
                        defaultValue={siteProfile.contact_email ?? ''}
                    />
                </label>
                <label className="ma-grow">
                    Ish vaqti
                    <input
                        name="support_hours"
                        maxLength={100}
                        defaultValue={siteProfile.support_hours ?? ''}
                    />
                </label>
            </div>
            <div className="ma-inline-form">
                {(
                    [
                        ['Telegram', 'telegram_url'],
                        ['Instagram', 'instagram_url'],
                        ['YouTube', 'youtube_url'],
                    ] as const
                ).map(([label, field]) => (
                    <label className="ma-grow" key={field}>
                        {label}
                        <input
                            name={field}
                            type="url"
                            maxLength={500}
                            defaultValue={siteProfile[field] ?? ''}
                        />
                    </label>
                ))}
            </div>
            <Feedback notice={notice} />
            <button type="submit" className="ma-button" disabled={busy}>
                Sozlamalarni saqlash
            </button>
        </form>
    );
}

export function Commissions() {
    const state = useMarketplaceData<CommissionSettings>(
        '/api/admin/commissions',
    );
    const action = useMarketplaceAction();
    const [form, setForm] = useState({ scope: 'global', key: '', percent: '' });

    return (
        <>
            <Feedback {...state} notice={action.notice} />
            {state.data && (
                <div className="panel-split">
                    <form
                        className="ma-card ma-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void action.run(async () => {
                                await marketplaceApi('/api/admin/commissions', {
                                    method: 'PUT',
                                    body: {
                                        scope: form.scope,
                                        basis_points: Math.round(
                                            Number(form.percent) * 100,
                                        ),
                                        ...(form.scope === 'vendor'
                                            ? { vendor_id: Number(form.key) }
                                            : form.scope === 'category'
                                              ? { category: form.key }
                                              : {}),
                                    },
                                });
                                setForm({
                                    scope: 'global',
                                    key: '',
                                    percent: '',
                                });
                                state.reload();
                            });
                        }}
                    >
                        <h2>
                            Komissiya stavkasi
                            <AdminInfo
                                label="Komissiya stavkasi"
                                text="Global, kategoriya yoki sotuvchi darajasini tanlab, platforma komissiyasini foizda kiriting."
                            />
                        </h2>
                        <p className="ma-muted">
                            Sotuvchi stavkasi kategoriya va global stavkadan
                            ustun. Tizimning boshlang‘ich stavkasi{' '}
                            {state.data.default_basis_points / 100}%.
                        </p>
                        <div className="ma-inline-form">
                            <label>
                                Qo‘llanish doirasi
                                <select
                                    value={form.scope}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            scope: event.target.value,
                                            key: '',
                                        })
                                    }
                                >
                                    <option value="global">Global</option>
                                    <option value="category">Kategoriya</option>
                                    <option value="vendor">Sotuvchi</option>
                                </select>
                            </label>
                            {form.scope === 'category' && (
                                <label>
                                    Kategoriya
                                    <select
                                        value={form.key}
                                        required
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                key: event.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Tanlang</option>
                                        {state.data.categories.map(
                                            (category) => (
                                                <option key={category}>
                                                    {category}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </label>
                            )}
                            {form.scope === 'vendor' && (
                                <label>
                                    Sotuvchi
                                    <select
                                        value={form.key}
                                        required
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                key: event.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Tanlang</option>
                                        {state.data.vendors.map((vendor) => (
                                            <option
                                                value={vendor.id}
                                                key={vendor.id}
                                            >
                                                {vendor.company_name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            <label>
                                Foiz
                                <input
                                    required
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={form.percent}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            percent: event.target.value,
                                        })
                                    }
                                />
                            </label>
                            <button
                                type="submit"
                                className="ma-button"
                                disabled={action.busy}
                            >
                                Stavkani saqlash
                            </button>
                        </div>
                    </form>
                    <section className="ma-card">
                        <h2>
                            Faol stavkalar
                            <AdminInfo
                                label="Faol stavkalar"
                                text="Amaldagi komissiya qoidalarini ko‘ring. Qoidani tahrirlash uchun tegishli qator tugmasini bosing."
                            />
                        </h2>
                        {state.data.rules.length ? (
                            <ul className="ma-settings-list">
                                {state.data.rules.map((rule) => (
                                    <li key={rule.id}>
                                        <div>
                                            <strong>
                                                {rule.vendor?.company_name ??
                                                    rule.category ??
                                                    'Global'}
                                            </strong>
                                            <small>
                                                {rule.vendor_id
                                                    ? 'Sotuvchi'
                                                    : rule.category
                                                      ? 'Kategoriya'
                                                      : 'Barcha buyurtmalar'}
                                            </small>
                                        </div>
                                        <strong>
                                            {rule.basis_points / 100}%
                                        </strong>
                                        <button
                                            type="button"
                                            className="ma-button ma-quiet"
                                            disabled={action.busy}
                                            onClick={() => {
                                                setForm({
                                                    scope: rule.vendor_id
                                                        ? 'vendor'
                                                        : rule.category
                                                          ? 'category'
                                                          : 'global',
                                                    key: String(
                                                        rule.vendor_id ??
                                                            rule.category ??
                                                            '',
                                                    ),
                                                    percent: String(
                                                        rule.basis_points / 100,
                                                    ),
                                                });
                                            }}
                                        >
                                            Tahrirlash
                                        </button>
                                        <button
                                            type="button"
                                            className="ma-button ma-danger"
                                            disabled={action.busy}
                                            onClick={() =>
                                                void action.run(async () => {
                                                    await marketplaceApi(
                                                        `/api/admin/commissions/${rule.id}`,
                                                        { method: 'DELETE' },
                                                    );
                                                    state.reload();
                                                }, 'Stavka olib tashlandi.')
                                            }
                                        >
                                            Olib tashlash
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <Empty>
                                Hozir boshlang‘ich global stavka amal qiladi.
                            </Empty>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}

export function Users({
    canEditRoles,
    actorId,
}: {
    canEditRoles: boolean;
    actorId: number;
}) {
    const [input, setInput] = useState('');
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(1);
    const state = useMarketplaceData<Page<Account>>(
        `/api/admin/users?${new URLSearchParams({ q: query, page: String(page) })}`,
    );
    const action = useMarketplaceAction();
    const [editing, setEditing] = useState<{ id: number; roles: string[] }>();

    return (
        <>
            <form
                className="ma-filters panel-search"
                onSubmit={(event) => {
                    event.preventDefault();
                    setQuery(input.trim());
                    setPage(1);
                }}
            >
                <label className="ma-grow">
                    Ism yoki email
                    <input
                        type="search"
                        maxLength={100}
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                    />
                </label>
                <button type="submit" className="ma-button">
                    <Search size={16} aria-hidden="true" />
                    Qidirish
                </button>
                <AdminInfo
                    label="Foydalanuvchilarni qidirish"
                    text="Akkauntni foydalanuvchi nomi yoki e-pochta manzili bo‘yicha toping."
                />
            </form>
            <Feedback {...state} notice={action.notice} />
            <RecordWorkspace
                data={state.data}
                empty="Foydalanuvchilar topilmadi."
                help="Akkauntni tanlang. Yonidagi kartada uning nomi, e-pochtasi, holati va rollari ochiladi."
                identify={(user) => ({
                    title: user.name,
                    description: user.email,
                })}
            >
                {(user) => (
                    <article className="ma-card" key={user.id}>
                        <div className="ma-item-heading">
                            <div>
                                <h2>
                                    {user.name}
                                    <AdminInfo
                                        label="Akkaunt tafsilotlari"
                                        text="Bu akkauntning e-pochtasi, faol yoki bloklangan holati va biriktirilgan rollarini ko‘rsatadi."
                                    />
                                </h2>
                                <p className="ma-muted">{user.email}</p>
                            </div>
                            <span
                                className={`ma-status ${user.blocked_at ? 'ma-status-rejected' : 'ma-status-approved'}`}
                            >
                                {user.blocked_at ? 'Bloklangan' : 'Faol'}
                            </span>
                        </div>
                        <div className="ma-tags">
                            {(user.roles.length
                                ? user.roles.map((role) => role.name)
                                : ['buyer']
                            ).map((role) => (
                                <span key={role}>
                                    {roleLabels[role] ?? role}
                                </span>
                            ))}
                        </div>
                        <div className="ma-actions">
                            {canEditRoles && (
                                <button
                                    type="button"
                                    className="ma-button ma-quiet"
                                    onClick={() =>
                                        setEditing({
                                            id: user.id,
                                            roles: user.roles.map(
                                                (role) => role.name,
                                            ),
                                        })
                                    }
                                >
                                    Rollarni tahrirlash
                                </button>
                            )}
                            {user.id !== actorId && (
                                <button
                                    type="button"
                                    className={`ma-button ${user.blocked_at ? 'ma-quiet' : 'ma-danger'}`}
                                    disabled={action.busy}
                                    onClick={() =>
                                        void action.run(async () => {
                                            await marketplaceApi(
                                                `/api/admin/users/${user.id}/block`,
                                                {
                                                    method: 'PUT',
                                                    body: {
                                                        blocked:
                                                            !user.blocked_at,
                                                    },
                                                },
                                            );
                                            state.reload();
                                        })
                                    }
                                >
                                    {user.blocked_at
                                        ? 'Blokdan chiqarish'
                                        : 'Bloklash'}
                                </button>
                            )}
                        </div>
                        {editing?.id === user.id && (
                            <form
                                className="ma-form"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    void action.run(async () => {
                                        await marketplaceApi(
                                            `/api/admin/users/${user.id}/roles`,
                                            {
                                                method: 'PUT',
                                                body: { roles: editing.roles },
                                            },
                                        );
                                        setEditing(undefined);
                                        state.reload();
                                    });
                                }}
                            >
                                <fieldset className="ma-role-list">
                                    <legend>
                                        Akkaunt rollari
                                        <AdminInfo
                                            label="Akkaunt rollari"
                                            text="Foydalanuvchiga beriladigan rollarni belgilang va o‘zgarishlarni saqlang. Har bir rol paneldagi ruxsatlarni belgilaydi."
                                        />
                                    </legend>
                                    {roleNames.map((role) => (
                                        <label key={role}>
                                            <input
                                                type="checkbox"
                                                checked={editing.roles.includes(
                                                    role,
                                                )}
                                                onChange={(event) => {
                                                    setEditing({
                                                        id: user.id,
                                                        roles: event.target
                                                            .checked
                                                            ? [
                                                                  ...editing.roles,
                                                                  role,
                                                              ]
                                                            : editing.roles.filter(
                                                                  (item) =>
                                                                      item !==
                                                                      role,
                                                              ),
                                                    });
                                                }}
                                            />
                                            {roleLabels[role] ?? role}
                                        </label>
                                    ))}
                                </fieldset>
                                <p className="ma-muted">
                                    Rol tanlanmasa, akkaunt oddiy foydalanuvchi
                                    bo‘ladi.
                                </p>
                                <div className="ma-actions">
                                    <button
                                        type="submit"
                                        className="ma-button"
                                        disabled={action.busy}
                                    >
                                        Rollarni saqlash
                                    </button>
                                    <button
                                        type="button"
                                        className="ma-button ma-quiet"
                                        onClick={() => setEditing(undefined)}
                                    >
                                        Bekor qilish
                                    </button>
                                </div>
                            </form>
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
