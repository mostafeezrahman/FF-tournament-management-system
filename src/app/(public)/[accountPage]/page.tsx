import { notFound } from 'next/navigation';
import { AccountPortal } from '@/components/account/AccountPortal';
import type { AccountPageKey } from '@/lib/account/api';

const accountPages: AccountPageKey[] = [
  'signup',
  'signin',
  'reset-password',
  'profile',
  'team',
  'tournaments',
  'settings',
];

export default async function AccountRoute({ params }: { params: Promise<{ accountPage: string }> }) {
  const { accountPage } = await params;
  if (!accountPages.includes(accountPage as AccountPageKey)) notFound();
  return <AccountPortal page={accountPage as AccountPageKey} />;
}
