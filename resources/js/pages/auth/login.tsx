import { useState } from 'react';
import { Form, Head, Link } from '@inertiajs/react';
import InputError from '@/components/input-error';
/* @chisel-registration */
import { register } from '@/routes';
/* @end-chisel-registration */
import { store } from '@/routes/login';
import { request } from '@/routes/password';
/* @chisel-passkeys */
import PasskeyVerify from '@/components/passkey-verify';
/* @end-chisel-passkeys */

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    const [showPassword, setShowPassword] = useState(false);

    return (
        <>
            <Head title="Tizimga kirish" />

            {/* @chisel-passkeys */}
            <PasskeyVerify />
            {/* @end-chisel-passkeys */}

            {status && <div className="mkt-auth-status">{status}</div>}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="mkt-auth-form"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="mkt-auth-field">
                            <label htmlFor="email">Elektron pochta</label>
                            <div className="mkt-auth-input-wrap">
                                <svg
                                    className="mkt-auth-input-icon"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect
                                        width="20"
                                        height="16"
                                        x="2"
                                        y="4"
                                        rx="2"
                                    />
                                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                </svg>
                                <input
                                    id="email"
                                    type="email"
                                    name="email"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="email"
                                    placeholder="sizning@email.uz"
                                    className="mkt-auth-input"
                                />
                            </div>
                            <InputError
                                message={errors.email}
                                className="mkt-auth-error"
                            />
                        </div>

                        <div className="mkt-auth-field">
                            <div className="mkt-auth-label-row">
                                <label htmlFor="password">Parol</label>
                                {canResetPassword && (
                                    <Link
                                        href={request()}
                                        className="mkt-auth-link-subtle"
                                        tabIndex={5}
                                    >
                                        Parolni unutdingizmi?
                                    </Link>
                                )}
                            </div>
                            <div className="mkt-auth-input-wrap">
                                <svg
                                    className="mkt-auth-input-icon"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect
                                        width="18"
                                        height="11"
                                        x="3"
                                        y="11"
                                        rx="2"
                                        ry="2"
                                    />
                                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                </svg>
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    className="mkt-auth-input has-toggle"
                                />
                                <button
                                    type="button"
                                    className="mkt-auth-eye"
                                    onClick={() => setShowPassword((v) => !v)}
                                    tabIndex={-1}
                                    aria-label={
                                        showPassword
                                            ? 'Parolni yashirish'
                                            : 'Parolni ko‘rsatish'
                                    }
                                >
                                    {showPassword ? (
                                        <svg
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.7"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                                            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                                            <line
                                                x1="1"
                                                y1="1"
                                                x2="23"
                                                y2="23"
                                            />
                                        </svg>
                                    ) : (
                                        <svg
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.7"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                            <InputError
                                message={errors.password}
                                className="mkt-auth-error"
                            />
                        </div>

                        <label className="mkt-auth-remember" htmlFor="remember">
                            <input
                                id="remember"
                                type="checkbox"
                                name="remember"
                                tabIndex={3}
                            />
                            <span>Meni eslab qolish</span>
                        </label>

                        <button
                            type="submit"
                            className="mkt-auth-submit"
                            tabIndex={4}
                            disabled={processing}
                            data-test="login-button"
                        >
                            <span>
                                {processing
                                    ? 'Kirilmoqda...'
                                    : 'Hisobga kirish'}
                            </span>
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M5 12h14" />
                                <path d="m12 5 7 7-7 7" />
                            </svg>
                        </button>

                        {/* @chisel-registration */}
                        <div className="mkt-auth-switch">
                            Hisobingiz yo‘qmi?{' '}
                            <Link href={register()} tabIndex={5}>
                                Ro‘yxatdan o‘tish
                            </Link>
                        </div>
                        {/* @end-chisel-registration */}
                    </>
                )}
            </Form>
        </>
    );
}

Login.layout = {
    title: 'Xush kelibsiz',
    description:
        'Buyurtmalar va shaxsiy kabinetni boshqarish uchun hisobingizga kiring',
};
