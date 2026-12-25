import type { Metadata } from 'next';
import { AssetDetailPage } from '../../../_master/asset-detail';
import type { SearchParams } from '../../../_master/parts';

export const metadata: Metadata = { title: 'Trailers · SmartFleet' };

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return <AssetDetailPage kind="trailer" params={params} searchParams={searchParams} />;
}
