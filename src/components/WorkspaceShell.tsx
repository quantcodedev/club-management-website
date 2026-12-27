import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BookOpen,
  Calendar,
  ClipboardList,
  FolderGit2,
  Hash,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ShieldCheck,
  Trophy,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { AppView, AuthUser, NotificationItem } from '../types';
import { MemberAvatar } from './BrandMark';
import { EDITORIAL_EASE } from './MotionPrimitives';

interface WorkspaceShellProps {
  currentView: AppView;
  user: AuthUser;
  unreadNotifications: number;
  onRefreshNotifications: () => void;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const VIEW_LABELS: Record<AppView, string> = {
  home: 'Public Home',
  about: 'About',
  login: 'Login',
  register: 'Register',
  dashboard: 'Student Dashboard',
  resources: 'Academic Resources',
  notices: 'Notice Board',
  events: 'Events',
  registrations: 'My Registrations',
  network: 'Student Network',
  projects: 'Projects & Recruitment',
  applications: 'My Applications',
  discussion: 'Discussion Lounge',
  leaderboard: 'Leaderboard & Apps',
  profile: 'Profile & Privacy',
  admin: 'Admin Console',
};

export function WorkspaceShell({
  currentView,
  user,
  unreadNotifications,
  onRefreshNotifications,
  onNavigate,
  onLogout,
  children,
}: WorkspaceShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const isFullBleed = currentView === 'discussion';

  useEffect(() => {
    if (!notifOpen) return;
    api
      .getNotifications()
      .then((res) => setNotifications(res.items))
      .catch(() => {});
  }, [notifOpen, unreadNotifications]);

  const handleMarkAllRead = async () => {
    await api.markNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    onRefreshNotifications();
  };

  const navGroups: Array<{
    title: string;
    items: Array<{ view: AppView; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      title: 'Workspace',
      items: [
        { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { view: 'profile', label: 'My Profile & Privacy', icon: UserCircle },
      ],
    },
    {
      title: 'Academics & Events',
      items: [
        { view: 'resources', label: 'Academic Resources', icon: BookOpen },
        { view: 'events', label: 'Events', icon: Calendar },
        { view: 'registrations', label: 'My Registrations', icon: ClipboardList },
        { view: 'notices', label: 'Notices', icon: Megaphone },
      ],
    },
    {
      title: 'Community & Build',
      items: [
        { view: 'leaderboard', label: 'Leaderboard & Apps', icon: Trophy },
        { view: 'discussion', label: 'Discussion Lounge', icon: Hash },
        { view: 'network', label: 'Network Directory', icon: Users },
        { view: 'projects', label: 'Projects & Recruitment', icon: FolderGit2 },
        { view: 'applications', label: 'My Applications', icon: ClipboardList },
      ],
    },
  ];

  if (user.role === 'ADMIN') {
    navGroups.push({
      title: 'Governance',
      items: [{ view: 'admin', label: 'Admin Console', icon: ShieldCheck }],
    });
  }

  const handleSelect = (view: AppView) => {
    setSidebarOpen(false);
    onNavigate(view);
  };

  return (
    <div className="min-h-screen flex bg-[#F6F3EC] text-[#171916]">
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-[#131411]/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Left Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#EFEAE0] border-r border-[#DDD6C8] flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex-1 overflow-y-auto">
          <div className="h-16 px-5 border-b border-[#DDD6C8] flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleSelect('home')}
              className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#171916] hover:text-[#D94E28] cursor-pointer whitespace-nowrap"
            >
              <span className="w-6 h-6 bg-[#171916] text-[#F6F3EC] flex items-center justify-center font-mono text-[10px] font-bold">
                L3
              </span>
              <span>L33TL3G10N</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-[#5E5C54] hover:text-[#171916]"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-4 space-y-6" aria-label="Workspace navigation">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#5E5C54]">
                  {group.title}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = currentView === item.view;
                  return (
                    <button
                      key={item.view}
                      type="button"
                      onClick={() => handleSelect(item.view)}
                      className={`relative w-full flex items-center gap-3 px-3 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active ? 'text-[#F6F3EC]' : 'text-[#171916]/80 hover:bg-[#E9E3D8] hover:text-[#171916]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="workspace-nav-active"
                          transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                          className="absolute inset-0 bg-[#171916] -z-0"
                        />
                      )}
                      <Icon
                        className={`w-4 h-4 shrink-0 relative z-10 ${
                          active ? 'text-[#E65B35]' : 'text-[#5E5C54]'
                        }`}
                      />
                      <span className="truncate relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#DDD6C8] bg-[#E9E3D8]/60 space-y-3">
          <div className="flex items-center gap-3">
            <MemberAvatar name={user.fullName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#171916] truncate">{user.fullName}</p>
              <p className="text-xs text-[#5E5C54] truncate">
                {user.role === 'ADMIN' ? 'Club Administrator' : 'Student Member'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelect('home')}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-[#DDD6C8] bg-[#FAF8F4] text-[#171916] hover:bg-[#E9E3D8] cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Public Site</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-[#DDD6C8] bg-[#FAF8F4] text-[#B83A18] hover:bg-[#E9E3D8] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#F6F3EC]/95 backdrop-blur-md border-b border-[#DDD6C8] px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#171916] hover:bg-[#E9E3D8]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#5E5C54] hidden sm:inline">Workspace</span>
              <span className="text-[#5E5C54] hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-[#171916] truncate">
                {VIEW_LABELS[currentView]}
              </h1>
            </div>
          </div>

          <div className="relative flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex items-center gap-2 px-3 py-1.5 text-sm font-medium border border-[#DDD6C8] bg-[#FAF8F4] hover:bg-[#E9E3D8] transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-[#171916]" />
              <span className="hidden sm:inline">Alerts</span>
              {unreadNotifications > 0 && (
                <span className="font-mono text-xs font-bold text-[#D94E28] tabular-nums">
                  ({unreadNotifications})
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                  className="absolute right-0 top-12 w-80 sm:w-96 bg-[#FAF8F4] border border-[#171916] shadow-xl z-50"
                >
                  <div className="px-4 py-3 border-b border-[#DDD6C8] flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#5E5C54]">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs font-medium text-[#B83A18] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#DDD6C8]">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-sm text-[#5E5C54]">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            if (!n.isRead) {
                              await api.markNotificationsRead(n.id);
                              onRefreshNotifications();
                            }
                            setNotifOpen(false);
                            if (
                              n.linkRoute === 'projects' ||
                              n.linkRoute === 'applications' ||
                              n.linkRoute === 'events' ||
                              n.linkRoute === 'discussion'
                            ) {
                              onNavigate(n.linkRoute as AppView);
                            }
                          }}
                          className={`w-full text-left p-3.5 hover:bg-[#EFEAE0] transition-colors cursor-pointer ${
                            n.isRead ? 'opacity-75' : 'bg-[#F6F3EC]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-[#171916]">{n.title}</p>
                            {!n.isRead && (
                              <span className="text-[11px] font-mono font-bold text-[#D94E28] shrink-0">
                                NEW
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#5E5C54] leading-relaxed">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className={isFullBleed ? 'flex-1 min-w-0' : 'flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto'}>
          {children}
        </main>
      </div>
    </div>
  );
}
