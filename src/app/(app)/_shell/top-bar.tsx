// The office app's shell (blueprint §10): the dark steel top bar with the groups, the company and
// account controls, the section tabs under it, and below 1024 px the Menu sheet. Server component;
// the parts that depend on the current path are client components in primary-nav.tsx.
import Link from 'next/link';
import type { SessionState } from '@/server/data';
import { Icon } from '@/app/_components/icons';
import { signOutAction, switchOrganisationAction } from '../../_actions/auth';
import { Wordmark } from '../../_components/frame';
import { trialText } from '../../_components/format';
import { MenuSheet } from './menu-sheet';
import type { NavGroupView } from './nav';
import { CurrentGroupLabel, PrimaryNav, SectionTabs, SheetNav } from './primary-nav';
import { ShellBehaviour } from './shell-behaviour';
import { BAR_CONTROL, GUTTER, PANEL, PANEL_ITEM, PANEL_LABEL, SHELL_FOCUS, SUMMARY } from './styles';

type Org = NonNullable<SessionState['org']>;

interface Viewer {
  name: string;
  email: string;
  org: Org;
  /** "Owner · Free trial, 9 days left". Matte until billing exists (M10); nothing is blocked. */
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
                  <button type="submit" className={PANEL_ITEM}>
                    <Icon name="building" />
                    <span className="min-w-0 truncate">{o.name}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {viewer.others.length > 0 && viewer.canOpenCompanySettings ? <hr className="border-rule my-1" /> : null}
      {viewer.canOpenCompanySettings ? (
        <Link href="/settings/organisation" className={PANEL_ITEM}>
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
      <span className="text-ui max-w-50 truncate font-semibold" title={viewer.org.name}>
        {viewer.org.name}
      </span>
      {viewer.line ? <span className="text-small text-on-shell-muted">{viewer.line}</span> : null}
    </span>
  );
}

/** From 1024 px: company name, role and trial line; its panel switches company. */
function CompanyControl({ viewer }: { viewer: Viewer }) {
  const hasPanel = viewer.others.length > 0 || viewer.canOpenCompanySettings;
  if (!hasPanel) {
    return (
      <div className="hidden items-center px-3 lg:flex">
        <CompanyHeading viewer={viewer} />
      </div>
    );
  }
  return (
    <details name="primary-nav" data-shell-menu="" className="group/menu relative hidden lg:flex">
      <summary className={`${SUMMARY} ${BAR_CONTROL} h-full gap-2 px-3`}>
        <CompanyHeading viewer={viewer} />
        <span className="inline-flex transition-transform group-open/menu:rotate-180 motion-reduce:transition-none">
          <Icon name="chevron-down" />
        </span>
      </summary>
      <div className={`${PANEL} right-0`}>
        <CompanyActions viewer={viewer} idPrefix="bar-company" />
      </div>
    </details>
  );
}

function AccountLinks() {
  return (
    <>
      <Link href="/account" className={PANEL_ITEM}>
        <Icon name="account" />
        Your account
      </Link>
      {/* Kept apart from ordinary items by a rule. */}
      <hr className="border-rule my-1" />
      <form action={signOutAction}>
        <button type="submit" className={PANEL_ITEM}>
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

/** Every width: the initials square; its panel has the name, email, Your account and Sign out. */
function AccountControl({ viewer }: { viewer: Viewer }) {
  const shown = initials(viewer.name);
  return (
    <details name="primary-nav" data-shell-menu="" className="group/menu relative flex">
      <summary
        // The visible initials start the accessible name (WCAG 2.5.3).
        aria-label={`${shown}, account: ${viewer.name}`}
        className={`${SUMMARY} ${SHELL_FOCUS} flex h-full items-center px-2 lg:px-3`}
      >
        <span
          aria-hidden="true"
          className="bg-shell-raised text-on-shell font-data text-small group-hover/menu:ring-on-shell-muted group-open/menu:ring-on-shell-muted flex size-8 items-center justify-center rounded-xs font-semibold group-hover/menu:ring-1 group-open/menu:ring-1"
        >
          {shown}
        </span>
      </summary>
      <div className={`${PANEL} right-0`}>
        <Who viewer={viewer} />
        <AccountLinks />
      </div>
    </details>
  );
}

/** The sheet's contents below 1024 px: company (with switching), every group, then the account. */
function SheetContents({ viewer, groups }: { viewer: Viewer; groups: NavGroupView[] }) {
  return (
    <div className="flex flex-col px-1">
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

export function TopBar({ state, groups }: { state: SessionState; groups: NavGroupView[] }) {
  const viewer = viewerFrom(state);
  return (
    <header className="sticky top-0 z-40">
      <ShellBehaviour />
      <div
        className={`bg-shell text-on-shell dark:border-rule flex h-14 items-stretch gap-2 lg:h-13 lg:gap-1 dark:border-b ${GUTTER}`}
      >
        {/* Below 1024 px: Menu, the current group's name, and from 768 px the company name. */}
        <div className="flex min-w-0 flex-1 items-center gap-3 lg:hidden">
          <MenuSheet>
            <SheetContents viewer={viewer} groups={groups} />
          </MenuSheet>
          <CurrentGroupLabel groups={groups} />
          <span
            className="text-ui text-on-shell-muted ml-auto hidden max-w-50 truncate md:block"
            title={viewer.org.name}
          >
            {viewer.org.name}
          </span>
        </div>
        {/* Mark only from 1024 to 1279 px; mark and wordmark from 1280. Same accessible name. */}
        <span className="text-on-shell hidden shrink-0 items-center pr-3 lg:flex xl:hidden">
          <Wordmark href="/dashboard" label="SmartFleet, dashboard" showText={false} onShell />
        </span>
        <span className="text-on-shell hidden shrink-0 items-center pr-3 xl:flex">
          <Wordmark href="/dashboard" label="SmartFleet, dashboard" onShell />
        </span>
        <PrimaryNav groups={groups} />
        <div className="flex shrink-0 items-stretch lg:ml-auto">
          <CompanyControl viewer={viewer} />
          <AccountControl viewer={viewer} />
        </div>
      </div>
      <SectionTabs groups={groups} />
    </header>
  );
}
