import Link from 'next/link';
import { AuthFrame } from './_components/frame';
import { focusRing } from './_components/styles';

// Never says whether a record exists in another company (CLAUDE.md rule 1): one answer for both.
export default function NotFound() {
  return (
    <AuthFrame
      title="Not found"
      intro="We couldn't find that page or record. It may not exist, or your role may not include it."
    >
      <Link href="/" className={`text-primary w-fit rounded-xs underline underline-offset-4 ${focusRing}`}>
        Go to the start
      </Link>
    </AuthFrame>
  );
}
