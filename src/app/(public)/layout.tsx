import { SiteFooter } from '@/components/SiteFooter';
import { getFooterConfig } from '@/lib/publicConfig';

export const dynamic = 'force-dynamic';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const footerConfig = await getFooterConfig();

  return (
    <>
      {children}
      <SiteFooter config={footerConfig} />
    </>
  );
}
