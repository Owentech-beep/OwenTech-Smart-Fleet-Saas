'use client';
// The dashboard hero, "Next to act on" (blueprint §9.12, §18.2), and the recent rail's link to it
// (§9.14). The server reads and words every slide; this only steps through them with Previous and
// Next, never on a timer, and tells the recent rail which record is shown, so that item gets the
// inset accent ring and aria-current. Stepping is instant (no animation): it is a change of record.
import Link from 'next/link';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Availability } from '@/domain/master-data';
import { HeroStage } from '../../_components/drawings/stage';
import type { DrawnUnit } from '../../_components/drawings/units';
import { IconChip } from '../../_components/frame';
import type { IconName } from '../../_components/icons';
import {
  AvailabilityBadge,
  ButtonLink,
  SampleMark,
  StatusMark,
  type StatusKind,
} from '../../_components/records';
import { IconButton } from '../../_components/segmented';
import { cardClass, cardPadding, focusRing } from '../../_components/styles';

/** One record in the hero, fully worded on the server. Plain data: it crosses to the client. */
export interface HeroSlide {
  id: string;
  kind: 'vehicle' | 'trailer';
  registration: string;
  isSample: boolean;
  /** The drawing's input (§9.12): the same thing a 3D view would take later. */
  units: DrawnUnit[];
  /** The drawing's text alternative. */
  drawingLabel: string;
  /** "Fleet no. T01", "Truck-tractor (horse)", "Axles not recorded". */
  facts: string[];
  availability: Availability;
  /** The most urgent recorded issue; null when this is the "last updated" record. */
  issue: { tier: StatusKind; icon: IconName; text: string; notes: string[] } | null;
  /** Shown above the identifier when there is nothing to act on: "Last updated". */
  caption?: string;
  actions: { href: string; label: string }[];
}

const Selected = createContext<string | null>(null);
const SetSelected = createContext<(id: string) => void>(() => {});
/** Shares which record the hero shows with the recent rail. */
function useSelected() {
  return useContext(Selected);
}

export function HeroSelection({ children, initial }: { children: ReactNode; initial: string | null }) {
  // The provider's value is set by the stepper below through this setter.
  const [id, setId] = useState(initial);
  return (
    <SetSelected.Provider value={setId}>
      <Selected.Provider value={id}>{children}</Selected.Provider>
    </SetSelected.Provider>
  );
}

/**
 * A recent-rail item (§9.14): a link tile when the viewer may open the record, else a plain tile.
 * The item the hero shows gets the 2 px inset accent ring and aria-current="true".
 */
export function RecentItem({
  id,
  href,
  className,
  children,
}: {
  id: string;
  href?: string;
  className: string;
  children: ReactNode;
}) {
  const current = useSelected() === id;
  const ring = current ? 'ring-accent ring-2 ring-inset' : '';
  return href ? (
    <Link
      href={href}
      aria-current={current ? 'true' : undefined}
      className={`${className} ${ring} ${focusRing}`}
    >
      {children}
    </Link>
  ) : (
    <div aria-current={current ? 'true' : undefined} className={`${className} ${ring}`}>
      {children}
    </div>
  );
}

/** The hero card with its Previous and Next controls ("2 of 7"). */
export function HeroStepper({
  slides,
  title,
  note,
}: {
  slides: HeroSlide[];
  title: string;
  /** A line under the header, e.g. "Nothing needs attention." */
  note?: string;
}) {
  const [index, setIndex] = useState(0);
  const select = useContext(SetSelected);
  const slide = slides[index]!;
  const many = slides.length > 1;
  const step = (by: number) => {
    const next = (index + by + slides.length) % slides.length;
    setIndex(next);
    select(slides[next]!.id);
  };
  const noun = slide.kind === 'vehicle' ? 'truck' : 'trailer';
  return (
    <section
      aria-labelledby="hero-title"
      className={`${cardClass} ${cardPadding} flex min-w-0 flex-col gap-4`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <IconChip icon={noun} />
          <div className="flex min-w-0 flex-col gap-1 pt-1.5">
            <h2 id="hero-title" className="text-card-title">
              {title}
            </h2>
            {note ? <p className="text-small text-muted">{note}</p> : null}
          </div>
        </div>
        {many ? (
          <div className="flex shrink-0 items-center gap-2">
            {/* Read out on every step, so the change of record is announced. */}
            <p aria-live="polite" className="text-small text-muted tabular-nums">
              {index + 1} of {slides.length}
              <span className="sr-only">: {slide.registration}</span>
            </p>
            <IconButton icon="chevron-left" label="Previous" onClick={() => step(-1)} />
            <IconButton icon="chevron-right" label="Next" onClick={() => step(1)} />
          </div>
        ) : null}
      </header>
      <div className="flex min-w-0 flex-col gap-2">
        {slide.caption ? <p className="text-label text-muted">{slide.caption}</p> : null}
        <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-ident text-ident-hero md:text-ident-hero-md lg:text-ident-hero-lg 2xl:text-ident-hero-xl min-w-0 [overflow-wrap:anywhere]">
            {slide.registration}
          </span>
          {slide.isSample ? <SampleMark /> : null}
        </p>
        <p className="text-muted flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {slide.facts.map((f, i) => (
            <span key={f} className="whitespace-nowrap">
              {f}
              {i < slide.facts.length - 1 ? <span aria-hidden="true"> ·</span> : null}
            </span>
          ))}
          <AvailabilityBadge value={slide.availability} />
        </p>
        {/* The issue line keeps its height between records, so stepping doesn't move the stage. */}
        <div className="flex min-h-6 flex-wrap content-start items-center gap-x-3 gap-y-1 max-sm:min-h-11.5">
          {slide.issue ? (
            <>
              <StatusMark kind={slide.issue.tier} icon={slide.issue.icon}>
                {slide.issue.text}
              </StatusMark>
              {slide.issue.notes.map((n) => (
                <span key={n} className="text-small text-muted">
                  {n}
                </span>
              ))}
            </>
          ) : null}
        </div>
      </div>
      <HeroStage units={slide.units} label={slide.drawingLabel} />
      {slide.actions.length ? (
        <div className="flex flex-wrap gap-3 max-sm:[&>*]:flex-1">
          {slide.actions.map((a) => (
            <ButtonLink key={a.href} href={a.href} variant="secondary">
              {a.label}
            </ButtonLink>
          ))}
        </div>
      ) : null}
    </section>
  );
}
