import { useState } from 'react';
import { Form, Head, Link } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
};

export default function Register({ passwordRules }: Props) {
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    return (
        <>
            <Head title="Ro‘yxatdan o‘tish" />

            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="mkt-auth-form"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="mkt-auth-field">
                            <label htmlFor="name">Ism va familiya</label>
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
                                    <circle cx="12" cy="8" r="4" />
                                    <path d="M4 21c1.8-4 14.2-4 16 0" />
                                </svg>
                                <input
                                    id="name"
                                    type="text"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="name"
                                    name="name"
                                    placeholder="Masalan: Azimjon Karimov"
                                    className="mkt-auth-input"
                                />
                            </div>
                            <InputError
                                message={errors.name}
                                className="mkt-auth-error"
                            />
                        </div>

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
                                    required
                                    tabIndex={2}
                                    autoComplete="email"
                                    name="email"
                                    placeholder="sizning@email.uz"
                                    className="mkt-auth-input"
                                />
                            </div>
                            <InputError
                                message={errors.email}
                                className="mkt-auth-error"
                            />
                        </div>

                        <div className="mkt-auth-row-2">
                            <div className="mkt-auth-field">
                                <label htmlFor="password">Parol</label>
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
                                        type={
                                            showPassword ? 'text' : 'password'
                                        }
                                        required
                                        tabIndex={3}
                                        autoComplete="new-password"
                                        name="password"
                                        placeholder="Kamida 8 belgi"
                                        passwordrules={passwordRules}
                                        className="mkt-auth-input has-toggle"
                                    />
                                    <button
                                        type="button"
                                        className="mkt-auth-eye"
                                        onClick={() =>
                                            setShowPassword((v) => !v)
                                        }
                                        tabIndex={-1}
                                        aria-label="Parolni ko‘rsatish"
                                    >
                                        <svg
                                            width="15"
                                            height="15"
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
                                    </button>
                                </div>
                                <InputError
                                    message={errors.password}
                                    className="mkt-auth-error"
                                />
                            </div>

                            <div className="mkt-auth-field">
                                <label htmlFor="password_confirmation">
                                    Parolni tasdiqlang
                                </label>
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
                                        <path d="M20 6 9 17l-5-5" />
                                    </svg>
                                    <input
                                        id="password_confirmation"
                                        type={showConfirm ? 'text' : 'password'}
                                        required
                                        tabIndex={4}
                                        autoComplete="new-password"
                                        name="password_confirmation"
                                        placeholder="Qayta kiriting"
                                        passwordrules={passwordRules}
                                        className="mkt-auth-input has-toggle"
                                    />
                                    <button
                                        type="button"
                                        className="mkt-auth-eye"
                                        onClick={() =>
                                            setShowConfirm((v) => !v)
                                        }
                                        tabIndex={-1}
                                        aria-label="Parolni ko‘rsatish"
                                    >
                                        <svg
                                            width="15"
                                            height="15"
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
                                    </button>
                                </div>
                                <InputError
                                    message={errors.password_confirmation}
                                    className="mkt-auth-error"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="mkt-auth-submit"
                            tabIndex={5}
                            disabled={processing}
                            data-test="register-user-button"
                        >
                            <span>
                                {processing
                                    ? 'Yaratilmoqda...'
                                    : 'Hisob yaratish'}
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

                        <div className="mkt-auth-switch">
                            Allaqachon hisobingiz bormi?{' '}
                            <Link href={login()} tabIndex={6}>
                                Tizimga kirish
                            </Link>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Yangi hisob yaratish',
    description:
        '222Naturals platformasida xaridlar va xizmatlardan foydalanish uchun ro‘yxatdan o‘ting',
};
