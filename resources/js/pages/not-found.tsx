import { Head, Link } from '@inertiajs/react';

export default function NotFound() {
    return (
        <>
            <Head title="404" />
            <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-8 py-16 text-center">
                <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                    404 — Sahifa topilmadi
                </h1>
                <Link
                    className="mt-6 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                    href="/"
                >
                    &larr; Bosh sahifaga qaytish
                </Link>
            </main>
        </>
    );
}
