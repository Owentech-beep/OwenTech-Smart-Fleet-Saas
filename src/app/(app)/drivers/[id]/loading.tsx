// While a detail page loads (blueprint §9.10): the detail shape, so nothing shifts when it arrives.
import { HeroDetailSkeleton } from '../../../_components/skeletons';

export default function Loading() {
  return <HeroDetailSkeleton stage={false} />;
}
