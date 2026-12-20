import type { Metadata } from 'next';
import { NewAssetPage } from '../../../_master/asset-pages';

export const metadata: Metadata = { title: 'Add a vehicle · SmartFleet' };

export default function Page() {
  return <NewAssetPage kind="vehicle" />;
}
