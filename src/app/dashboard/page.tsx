import { permanentRedirect } from 'next/navigation';

export default function RemovedDashboardPage() {
  permanentRedirect('/profile');
}
