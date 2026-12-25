// While the dashboard loads (blueprint §9.10): its own shape, on the same bento and at the same
// sizes as the cards it stands for, so nothing shifts when the data arrives. Static bars, no
// shimmer (§11).
import { StageBox } from '../../_components/drawings/stage';
import { Bar, CardTitle, HeaderSkeleton, Loading } from '../../_components/skeletons';
import { cardClass, cardPadding } from '../../_components/styles';
import {
  Bento,
  CentrePair,
  CentreZone,
  LeftZone,
  ORDER,
  RECENT_EXTRA,
  RECENT_GRID,
  RightZone,
  TileGrid,
} from '../../_components/bento';

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);
const card = `${cardClass} ${cardPadding} flex min-w-0 flex-col gap-4`;

export default function DashboardLoading() {
  return (
    <Loading>
      <HeaderSkeleton display />
      <Bento>
        <LeftZone>
          <TileGrid>
            {rows(4).map((i) => (
              <li key={i} className="flex min-w-0">
                <div className={`${cardClass} flex min-h-32 w-full flex-col gap-1 p-4`}>
                  <div className="bg-band size-8 rounded-full" />
                  <Bar className="h-4.5 w-24 max-w-full" />
                  <Bar className="h-8 w-10" />
                  <Bar className="h-4.5 w-20 max-w-full" />
                </div>
              </li>
            ))}
          </TileGrid>
          <div className={`${card} ${ORDER.setup}`}>
            <CardTitle width="w-44" />
            <div className="flex flex-col gap-1">
              {rows(5).map((i) => (
                <div key={i} className="flex min-h-10 items-center gap-3 py-1.5">
                  <div className="bg-band size-6 shrink-0 rounded-full" />
                  <Bar className="h-4 flex-1" />
                </div>
              ))}
            </div>
          </div>
        </LeftZone>
        <CentreZone>
          <div className={`${card} ${ORDER.hero}`}>
            <CardTitle width="w-32" />
            <div className="flex flex-col gap-2">
              <Bar className="md:h-11 lg:h-13 2xl:h-17 h-10 w-64 max-w-full" />
              <Bar className="h-5.5 w-72 max-w-full" />
              <Bar className="h-6 w-56 max-w-full" />
            </div>
            <StageBox className="bg-track" />
            <Bar className="h-10 w-32" />
          </div>
          <CentrePair>
            <div className={`${card} ${ORDER.readiness}`}>
              <CardTitle width="w-36" />
              {rows(2).map((g) => (
                <div key={g} className="flex flex-col gap-2">
                  <div className="flex h-8 items-end">
                    <Bar className="h-4.5 w-24" />
                  </div>
                  <Bar className="h-3 w-full rounded-full" />
                  <div className="flex flex-col">
                    {rows(3).map((i) => (
                      <div key={i} className="flex min-h-10 items-center gap-2.5">
                        <div className="bg-band size-6 shrink-0 rounded-full" />
                        <Bar className="h-4 flex-1" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className={`${card} ${ORDER.map}`}>
              <CardTitle width="w-44" />
              <div className="bg-band rounded-tile aspect-[4/3] w-full" />
              <Bar className="h-4.5 w-48 max-w-full" />
            </div>
          </CentrePair>
        </CentreZone>
        <RightZone>
          <div className={`${card} h-full`}>
            <CardTitle width="w-36" />
            <div className={RECENT_GRID}>
              {rows(6).map((i) => (
                <div
                  key={i}
                  className={`bg-band rounded-tile min-w-0 flex-col gap-2 p-3 ${i >= 4 ? RECENT_EXTRA : 'flex'}`}
                >
                  <Bar className="h-5 w-28" />
                  <Bar className="h-4.5 w-20" />
                  <div className="bg-surface rounded-inner h-18" />
                  <Bar className="h-4.5 w-40 max-w-full" />
                </div>
              ))}
            </div>
          </div>
        </RightZone>
      </Bento>
    </Loading>
  );
}
