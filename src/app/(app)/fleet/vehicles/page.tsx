import type { Metadata } from 'next';
import { AssetListPage } from '../../_master/asset-pages';
import type { SearchParams } from '../../_master/parts';

export const metadata: Metadata = { title: 'Vehicles · SmartFleet' };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <AssetListPage kind="vehicle" searchParams={searchParams} />;
}
