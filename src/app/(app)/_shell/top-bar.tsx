// The office app's bars (blueprint §10.2, §10.4): from 1024 px the top strip on the canvas (the mark
// and wordmark above the rail, the company control and the account control on the right); below
// 1024 px the phone bar with Menu, the mark, the current group and the account control. Server
// component; the parts that depend on the current path are client components in primary-nav.tsx.
import Link from 'next/link';
import type { SessionState } from '@/server/data';
import { Icon } from '@/app/_components/icons';
import { menuItemClass } from '@/app/_components/styles';
import { signOutAction, switchOrganisationAction } from '../../_actions/auth';
import { Wordmark } from '../../_components/frame';
import { trialText } from '../../_components/format';
import { MenuSheet } from './menu-sheet';
import type { NavGroupView } from './nav';
import { CurrentGroupLabel, SheetNav } from './primary-nav';
import { INITIALS, INSET_FOCUS, PANEL, PANEL_LABEL, SUMMARY } from './styles';

type Org = NonNullable<SessionState['org']>;

interface Viewer {
  name: string;
  email: string;
  org: Org;
  /** "Owner · Free trial, 9 days left". Plain until billing exists (M10); nothing is blocked. */
  line: string;
  others: SessionState['organisations'];
  canOpenCompanySettings: boolean;
}

/** "AS" for A. Sample: first letters of the first and last words. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : '';
  return `${first}${last}`.toUpperCase() || '?';
}

function viewerFrom(state: SessionState): Viewer {
  const org = state.org!;
  const trial = org.status === 'trial' ? trialText(org.trialEndsAt, org.timezone) : null;
  return {
    name: state.name,
    email: state.email,
    org,
    line: [state.role?.name, trial].filter(Boolean).join(' · '),
    others: state.organisations.filter((o) => o.id !== org.id),
    canOpenCompanySettings: state.permissions.includes('org.settings.view'),
  };
}

/** "Switch company" (the other companies as form buttons) and "Company settings". */
function CompanyActions({ viewer, idPrefix }: { viewer: Viewer; idPrefix: string }) {
  return (
    <>
      {viewer.others.length > 0 ? (
        <div className="flex flex-col">
          <p id={`${idPrefix}-switch`} className={PANEL_LABEL}>
            Switch company
          </p>
          <ul aria-labelledby={`${idPrefix}-switch`}>
            {viewer.others.map((o) => (
              <li key={o.id}>
                <form action={switchOrganisationAction}>
                  <input type="hidden" name="orgId" value={o.id} />
                  <button type="submit" className={menuItemClass}>
                    <Icon name="building" />
                    <span className="min-w-0 truncate">{o.name}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {viewer.others.length > 0 && viewer.canOpenCompanySettings ? (
        <hr className="border-rule mx-1.5 my-1" />
      ) : null}
      {viewer.canOpenCompanySettings ? (
        <Link href="/settings/organisation" className={menuItemClass}>
          <Icon name="company" />
          Company settings
        </Link>
      ) : null}
    </>
  );
}

function CompanyHeading({ viewer }: { viewer: Viewer }) {
  return (
    <span className="flex min-w-0 flex-col text-left">
      <span className="text-field-label max-w-50 truncate font-semibold" title={viewer.org.name}>
        {viewer.org.name}
      </span>
      {viewer.line ? <span className="text-small text-muted truncate">{viewer.line}</span> : null}
    </span>
  );
}

/** The company control's pill: surface, level 1. */
const COMPANY_PILL =
  'bg-surface border-card-edge shadow-card flex min-h-11 items-center gap-2 rounded-full border py-1 pr-3 pl-4';

/** From 1024 px: company name, role and trial line; its menu switches company. */
function CompanyControl({ viewer }: { viewer: Viewer }) {
  const hasPanel = viewer.others.length > 0 || viewer.canOpenCompanySettings;
  if (!hasPanel) {
    return (
      <div className={`${COMPANY_PILL} pr-4`}>
        <CompanyHeading viewer={viewer} />
      </div>
    );
  }
  return (
    <details name="primary-nav" data-shell-menu="" className="group/menu relative flex">
      <summary
        className={`${SUMMARY} ${COMPANY_PILL} hover:bg-hover transition-[background-color] ${INSET_FOCUS}`}
      >
        <CompanyHeading viewer={viewer} />
        <span className="text-muted inline-flex transition-transform group-open/menu:rotate-180 motion-reduce:transition-none">
          <Icon name="chevron-down" />
        </span>
      </summary>
      <div className={`${PANEL} right-0 origin-top-right`}>
        <CompanyActions viewer={viewer} idPrefix="bar-company" />
      </div>
    </details>
  );
}

function AccountLinks() {
  return (
    <>
      <Link href="/account" className={menuItemClass}>
        <Icon name="account" />
        Your account
      </Link>
      {/* Kept apart from ordinary items by a rule. */}
      <hr className="border-rule mx-1.5 my-1" />
      <form action={signOutAction}>
        <button type="submit" className={menuItemClass}>
          <Icon name="sign-out" />
          Sign out
        </button>
      </form>
    </>
  );
}

function Who({ viewer }: { viewer: Viewer }) {
  return (
    <div className="flex min-w-0 flex-col px-3 py-2">
      <span className="text-ui truncate font-semibold">{viewer.name}</span>
      <span className="text-small text-muted truncate" title={viewer.email}>
        {viewer.email}
      </span>
    </div>
  );
}

/** Every width: the initials circle; its menu has the name, email, Your account and Sign out. */
function AccountControl({ viewer }: { viewer: Viewer }) {
  const shown = initials(viewer.name);
  return (
    <details name="primary-nav" data-shell-menu="" className="group/menu relative flex">
      <summary
        // The visible initials start the accessible name (WCAG 2.5.3).
        aria-label={`${shown}, account: ${viewer.name}`}
        className={`${SUMMARY} flex size-11 items-center justify-center rounded-full ${INSET_FOCUS}`}
      >
        <span aria-hidden="true" className={INITIALS}>
          {shown}
        </span>
      </summary>
      <div className={`${PANEL} right-0 origin-top-right`}>
        <Who viewer={viewer} />
        <AccountLinks />
      </div>
    </details>
  );
}

/** The sheet's contents below 1024 px: company (with switching), every group, then the account. */
function SheetContents({ viewer, groups }: { viewer: Viewer; groups: NavGroupView[] }) {
  return (
    <div className="flex flex-col px-2">
      <section aria-label="Company" className="border-rule flex flex-col border-b py-2">
        <div className="flex flex-col px-3 py-2">
          <span className="text-ui font-semibold break-words">{viewer.org.name}</span>
          {viewer.line ? <span className="text-small text-muted">{viewer.line}</span> : null}
        </div>
        <CompanyActions viewer={viewer} idPrefix="sheet-company" />
      </section>
      <SheetNav groups={groups} />
      <section aria-label="Your account" className="border-rule flex flex-col border-t py-2">
        <Who viewer={viewer} />
        <AccountLinks />
      </section>
    </div>
  );
}

/** From 1024 px (§10.2): 56 px on the canvas, sticky, across the rail and the work area. */
export function TopStrip({ state }: { state: SessionState }) {
  const viewer = viewerFrom(state);
  return (
    <header className="bg-ground sticky top-0 z-40 col-span-2 hidden h-14 items-center gap-4 pr-6 pl-4 lg:flex 2xl:pr-8">
      <Wordmark href="/dashboard" label="SmartFleet, dashboard" />
      {/* The centre is reserved for global search once Owen dates it (O2); empty until then. */}
      <div className="ml-auto flex items-center gap-3">
        <CompanyControl viewer={viewer} />
        <AccountControl viewer={viewer} />
      </div>
    </header>
  );
}

/** Below 1024 px (§10.4): Menu, the mark, the current group, the company name from 768, the account. */
export function PhoneBar({ state, groups }: { state: SessionState; groups: NavGroupView[] }) {
  const viewer = viewerFrom(state);
  return (
    <header className="bg-surface border-rule sticky top-0 z-40 flex h-14 items-center gap-3 border-b px-4 sm:px-6 lg:hidden">
      <MenuSheet>
        <SheetContents viewer={viewer} groups={groups} />
      </MenuSheet>
      <Wordmark href="/dashboard" label="SmartFleet, dashboard" showText={false} className="shrink-0" />
      <CurrentGroupLabel groups={groups} />
      <span className="text-small text-muted hidden max-w-50 truncate md:block" title={viewer.org.name}>
        {viewer.org.name}
      </span>
      <AccountControl viewer={viewer} />
    </header>
  );
}
