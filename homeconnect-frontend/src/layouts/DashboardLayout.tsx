import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUnreadMessages } from '@/hooks/useUnread';

interface DashboardLink {
  to: string;
  label: string;
  end?: boolean;
}

export function DashboardLayout({ links }: { links: DashboardLink[] }) {
  const { user } = useAuth();
  const unread = useUnreadMessages(user?.role === 'customer' || user?.role === 'business');
  const unreadMessages = unread.data ?? 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200 pb-2" aria-label="Dashboard">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end ?? false}
            className={({ isActive }) =>
              `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
                isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100'
              }`
            }
          >
            {link.label}
            {link.to.endsWith('/messages') && unreadMessages > 0 && (
              <span
                aria-label={`${unreadMessages} unread`}
                className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white"
              >
                {unreadMessages}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}