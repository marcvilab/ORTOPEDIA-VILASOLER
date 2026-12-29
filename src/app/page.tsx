'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function RootRedirectPage() {
  const router = useRouter();
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

  useEffect(() => {
    router.replace('/ca/');
  }, [router]);

  return (
    <html lang="ca">
      <head>
        <meta httpEquiv="refresh" content={`0;url=${basePath}/ca/`} />
      </head>
      <body className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-900">
        <p className="text-sm">
          Redirigint a{' '}
          <a href={`${basePath}/ca/`} className="font-semibold underline">
            Ortopèdia Soler (Català)
          </a>
          ...
        </p>
      </body>
    </html>
  );
}
