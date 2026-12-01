import { Head, Link } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { logout } from '@/routes';

export default function VerifyEmail() {
    return (
        <>
            <Head title="Email verification" />

            <div className="space-y-6 text-center">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Email verification is disabled. You can proceed directly to
                    the website.
                </p>

                <div>
                    <Link
                        href="/"
                        className="inline-block rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow transition hover:bg-zinc-800"
                    >
                        Go to Home
                    </Link>
                </div>

                <TextLink href={logout()} className="mx-auto block text-sm">
                    Log out
                </TextLink>
            </div>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Email verification',
    description: 'Email verification is not required.',
};
