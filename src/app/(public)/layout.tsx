import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { SiteFooter } from '@/components/SiteFooter';
import { PublicLocaleProvider } from '@/components/PublicLocaleProvider';
import { RouteNavigationProgress } from '@/components/RouteNavigationProgress';
import { getFooterConfig } from '@/lib/publicConfig';
import type { Locale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

async function PublicFooter() {
  const footerConfig = await getFooterConfig();
  return <SiteFooter config={footerConfig} />;
}

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  return (
    <PublicLocaleProvider initialLocale={locale}>
      <RouteNavigationProgress />
      {children}
      <Suspense fallback={null}>
        <PublicFooter />
      </Suspense>
    </PublicLocaleProvider>
  );
}
