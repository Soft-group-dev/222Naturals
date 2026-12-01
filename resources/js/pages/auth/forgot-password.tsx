import { Form, Head, Link } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { login } from '@/routes';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="Parolni tiklash" />

            {status && <div className="mkt-auth-status">{status}</div>}

            <Form {...email.form()} className="mkt-auth-form">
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
                                    autoComplete="off"
                                    autoFocus
                                    placeholder="sizning@email.uz"
                                    className="mkt-auth-input"
                                />
                            </div>
                            <InputError
                                message={errors.email}
                                className="mkt-auth-error"
                            />
                        </div>

                        <button
                            type="submit"
                            className="mkt-auth-submit"
                            disabled={processing}
                            data-test="email-password-reset-link-button"
                        >
                            <span>
                                {processing
                                    ? 'Yuborilmoqda...'
                                    : 'Tiklash havolasini yuborish'}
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
                            Parolingiz esingizga tushdimi?{' '}
                            <Link href={login()}>Tizimga kirish</Link>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Parolni tiklash',
    description:
        'Parolni tiklash havolasini olish uchun elektron pochtangizni kiriting',
};
