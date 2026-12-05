import { Suspense } from 'react';
import { SiteFooter } from '@/components/SiteFooter';
import { getFooterConfig } from '@/lib/publicConfig';

export const dynamic = 'force-dynamic';

async function PublicFooter() {
  const footerConfig = await getFooterConfig();
  return <SiteFooter config={footerConfig} />;
}

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Suspense fallback={null}>
        <PublicFooter />
      </Suspense>
    </>
  );
}
