import Link from 'next/link';
import { AuthFrame } from './_components/frame';

export default function NotFound() {
  return (
    <AuthFrame title="Not found" intro="That page or record doesn't exist, or you don't have access to it.">
      <Link href="/" className="text-accent-ink font-semibold underline underline-offset-4">
        Go to the start
      </Link>
    </AuthFrame>
  );
}
