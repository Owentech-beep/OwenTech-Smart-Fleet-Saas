// While a page loads (blueprint §9.10): the list shape, the most common page. The dashboard and the
// detail pages have their own shapes in their folders.
import { ListSkeleton } from '../_components/skeletons';

export default function Loading() {
  return <ListSkeleton />;
}
