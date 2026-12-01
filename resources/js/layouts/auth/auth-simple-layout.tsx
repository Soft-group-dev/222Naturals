import { Link, usePage } from '@inertiajs/react';
import { home, login, register } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { url } = usePage();
    const isLogin = url.startsWith('/login');
    const isRegister = url.startsWith('/register');

    return (
        <div className="mkt-auth-shell">
            <header className="mkt-auth-header">
                <div className="mkt-auth-header-inner">
                    <Link href={home()} className="mkt-auth-brand">
                        <span className="mkt-auth-brand-mark">
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.9"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.4 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z" />
                                <path d="M2 21c0-3 1.8-5.4 5.1-6C9.5 14.5 12 13 13 12" />
                            </svg>
                        </span>
                        <span className="mkt-auth-brand-text">
                            222<span>Naturals</span>
                        </span>
                    </Link>

                    <Link href={home()} className="mkt-auth-back">
                        <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M19 12H5" />
                            <path d="m12 19-7-7 7-7" />
                        </svg>
                        <span>Katalogga qaytish</span>
                    </Link>
                </div>
            </header>

            <main className="mkt-auth-main">
                <div className="mkt-auth-container">
                    <aside className="mkt-auth-showcase">
                        <div className="mkt-auth-showcase-top">
                            <span className="mkt-auth-badge">
                                <i /> Tabiiy &amp; Ekologik Marketpleys
                            </span>
                            <h2>
                                Sog‘lom hayot va tabiiy mahsulotlar{' '}
                                <em>yagona makonda</em>
                            </h2>
                            <p>
                                222Naturals — sertifikatlangan tabiiy
                                mahsulotlar, raqamli sog‘lomlashtirish
                                dasturlari va malakali mutaxassislar xizmatini
                                birlashtirgan platforma.
                            </p>
                        </div>

                        <div className="mkt-auth-pillars">
                            <div className="mkt-auth-pillar">
                                <span className="mkt-auth-pillar-icon">
                                    <svg
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                                        <path d="M3 6h18" />
                                        <path d="M16 10a4 4 0 0 1-8 0" />
                                    </svg>
                                </span>
                                <div>
                                    <strong>Tabiiy mahsulotlar</strong>
                                    <span>
                                        100% organik tarkib va tezkor yetkazib
                                        berish
                                    </span>
                                </div>
                            </div>

                            <div className="mkt-auth-pillar">
                                <span className="mkt-auth-pillar-icon">
                                    <svg
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M12 3v12" />
                                        <path d="m7 10 5 5 5-5" />
                                        <path d="M5 21h14" />
                                    </svg>
                                </span>
                                <div>
                                    <strong>Raqamli yuklamalar</strong>
                                    <span>
                                        Video kurslar, menyular va qo‘llanmalar
                                    </span>
                                </div>
                            </div>

                            <div className="mkt-auth-pillar">
                                <span className="mkt-auth-pillar-icon">
                                    <svg
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <rect
                                            x="3"
                                            y="4"
                                            width="18"
                                            height="18"
                                            rx="2"
                                        />
                                        <path d="M16 2v4M8 2v4M3 10h18" />
                                    </svg>
                                </span>
                                <div>
                                    <strong>Ekspert xizmatlari</strong>
                                    <span>
                                        Dietolog va mutaxassislar bilan onlayn
                                        qabul
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="mkt-auth-showcase-foot">
                            <span>Tekshirilgan sotuvchilar</span>
                            <span>•</span>
                            <span>Xavfsiz to‘lov</span>
                            <span>•</span>
                            <span>Sifat kafolati</span>
                        </div>
                    </aside>

                    <section className="mkt-auth-card">
                        {(isLogin || isRegister) && (
                            <div className="mkt-auth-tabs" role="tablist">
                                <Link
                                    href={login()}
                                    className={`mkt-auth-tab ${isLogin ? 'active' : ''}`}
                                >
                                    Kirish
                                </Link>
                                <Link
                                    href={register()}
                                    className={`mkt-auth-tab ${isRegister ? 'active' : ''}`}
                                >
                                    Ro‘yxatdan o‘tish
                                </Link>
                            </div>
                        )}

                        <div className="mkt-auth-card-head">
                            <h1>{title}</h1>
                            {description && <p>{description}</p>}
                        </div>

                        {children}
                    </section>
                </div>
            </main>
        </div>
    );
}
