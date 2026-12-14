import { permanentRedirect } from 'next/navigation';

export default function RemovedHistoryPage() {
  permanentRedirect('/profile');
}
