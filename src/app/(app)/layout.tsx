import { requireTenant } from '@/server/auth/session';
import { visibleNav } from './_shell/nav';
import { GUTTER } from './_shell/styles';
import { TopBar } from './_shell/top-bar';

// Every page under here needs a fully signed-in session with an active organisation. The navigation
// shows only what this person's role may open; each page still checks its own permission.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { state } = await requireTenant();
  const groups = visibleNav(state.permissions);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="bg-surface text-primary text-ui outline-focus sr-only rounded-xs px-3 py-2 outline-2 outline-offset-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        Skip to content
      </a>
      <TopBar state={state} groups={groups} />
      {/* Lists run the full work area up to 1600 px (w-list); pages narrow themselves (§7). */}
      <main
        id="main"
        className={`max-w-list mx-auto flex w-full min-w-0 flex-1 flex-col gap-5 py-5 sm:py-6 min-[90rem]:gap-6 ${GUTTER}`}
      >
        {children}
      </main>
    </div>
  );
}
