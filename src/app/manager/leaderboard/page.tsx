import type { Metadata } from 'next';
import { LeaderboardManager } from '@/components/manager/LeaderboardManager';

export const metadata: Metadata = {
  title: 'Leaderboard Control | Baliadangi BOOYAH Cup',
  robots: { index: false, follow: false },
};

export default function ManagerLeaderboardPage() {
  return <LeaderboardManager />;
}
