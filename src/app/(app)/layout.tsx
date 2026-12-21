import { cookies } from 'next/headers';
import { requireTenant } from '@/server/auth/session';
import { RAIL_COOKIE, visibleNav } from './_shell/nav';
import { Rail } from './_shell/primary-nav';
import { ShellBehaviour } from './_shell/shell-behaviour';
import { ShellFrame } from './_shell/shell-frame';
import { PhoneBar, TopStrip } from './_shell/top-bar';

// Every page under here needs a fully signed-in session with an active organisation. The navigation
// shows only what this person's role may open; each page still checks its own permission.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { state } = await requireTenant();
  const groups = visibleNav(state.permissions);
  // The viewer's rail choice from 1600 px (§10.2): pinned open unless they closed it.
  const pinned = (await cookies()).get(RAIL_COOKIE)?.value !== 'closed';

  return (
    <ShellFrame pinned={pinned} groups={groups}>
      <a
        href="#main"
        className="bg-surface text-ink text-ui outline-focus shadow-menu sr-only rounded-full px-4 py-2 outline-2 outline-offset-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        Skip to content
      </a>
      <ShellBehaviour />
      <PhoneBar state={state} groups={groups} />
      <TopStrip state={state} />
      <Rail groups={groups} />
      {/* Lists and the bento run the full work area up to 1600 px (w-list); forms narrow themselves
          (§7). From 1024 px the left edge is 24 px after the rail (§6.1). */}
      <main
        id="main"
        className="max-w-list flex w-full min-w-0 flex-col gap-4 px-4 pt-5 pb-10 sm:px-6 lg:col-start-2 lg:row-start-2 lg:pt-0 2xl:gap-5 2xl:pr-8"
      >
        {children}
      </main>
    </ShellFrame>
  );
}
