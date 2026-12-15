import { LoaderCircle } from 'lucide-react';

export default function Loading() {
  return (
    <main
      className="flex min-h-[70vh] flex-1 items-center justify-center bg-arena-950"
      role="status"
      aria-live="polite"
    >
      <LoaderCircle className="h-8 w-8 animate-spin text-volt-400" aria-hidden="true" />
      <span className="sr-only">Loading page</span>
    </main>
  );
}
