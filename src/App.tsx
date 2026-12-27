import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Bell, X } from 'lucide-react';
import { PageTransition } from './components/MotionPrimitives';
import { PublicShell } from './components/PublicShell';
import { WorkspaceShell } from './components/WorkspaceShell';
import { api } from './services/api';
import { wsClient } from './services/wsClient';
import type { AppView, AuthUser, NetworkMember, NotificationItem } from './types';
import { AboutView } from './views/AboutView';
import { AdminView } from './views/AdminView';
import { AuthView } from './views/AuthView';
import { DashboardView } from './views/DashboardView';
import { DiscussionView } from './views/DiscussionView';
import { EventsView } from './views/EventsView';
import { LandingView } from './views/LandingView';
import { LeaderboardView } from './views/LeaderboardView';
import { NetworkView } from './views/NetworkView';
import { NoticesView } from './views/NoticesView';
import { ProfileView } from './views/ProfileView';
import { ProjectsView } from './views/ProjectsView';
import { ResourcesView } from './views/ResourcesView';

const WORKSPACE_VIEWS = new Set<AppView>([
  'dashboard',
  'registrations',
  'applications',
  'profile',
  'admin',
]);

const VALID_VIEWS = new Set<AppView>([
  'home',
  'about',
  'login',
  'register',
  'dashboard',
  'resources',
  'notices',
  'events',
  'registrations',
  'network',
  'projects',
  'applications',
  'discussion',
  'leaderboard',
  'profile',
  'admin',
]);

function readViewFromHash(): AppView {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0] as AppView;
  return VALID_VIEWS.has(hash) ? hash : 'home';
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<NetworkMember | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [currentView, setCurrentView] = useState<AppView>(() => readViewFromHash());
  const [inWorkspace, setInWorkspace] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [focusProjectId, setFocusProjectId] = useState<number | null>(null);
  const [liveToast, setLiveToast] = useState<NotificationItem | null>(null);

  const refreshSession = async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      setProfile(res.profile);
      setUnreadNotifications(res.unreadNotifications);
      return res.user;
    } catch {
      setUser(null);
      setProfile(null);
      setUnreadNotifications(0);
      return null;
    } finally {
      setBootstrapping(false);
    }
  };

  useEffect(() => {
    refreshSession().then((authedUser) => {
      const hashView = readViewFromHash();
      if (WORKSPACE_VIEWS.has(hashView)) {
        if (authedUser) {
          setInWorkspace(true);
          if (hashView === 'admin' && authedUser.role !== 'ADMIN') {
            setCurrentView('dashboard');
          } else {
            setCurrentView(hashView);
          }
        } else {
          setCurrentView('login');
          setInWorkspace(false);
        }
      }
    });
  }, []);

  // Keep URL hash synced with current view
  useEffect(() => {
    const targetHash = `#${currentView}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [currentView]);

  useEffect(() => {
    const onHashChange = () => {
      const view = readViewFromHash();
      setCurrentView(view);
      if (WORKSPACE_VIEWS.has(view) && user) {
        setInWorkspace(true);
      } else if (view === 'home' || view === 'about') {
        setInWorkspace(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [user]);

  // Global WebSocket connection for authenticated users (live notifications & recruit alerts)
  useEffect(() => {
    if (!user) return;
    wsClient.connect();
    const unsub = wsClient.on(
      'notification:new',
      (payload: { notification?: NotificationItem; unreadCount?: number }) => {
        if (typeof payload?.unreadCount === 'number') {
          setUnreadNotifications(payload.unreadCount);
        } else {
          setUnreadNotifications((prev) => prev + 1);
        }
        if (payload?.notification) {
          setLiveToast(payload.notification);
          setTimeout(() => {
            setLiveToast((curr) =>
              curr?.id === payload.notification?.id ? null : curr
            );
          }, 6500);
        }
      }
    );
    return () => {
      unsub();
    };
  }, [user?.id]);

  const navigate = (nextView: AppView, projectId?: number) => {
    if (projectId) {
      setFocusProjectId(projectId);
    } else if (nextView !== 'projects') {
      setFocusProjectId(null);
    }

    if (WORKSPACE_VIEWS.has(nextView)) {
      if (!user) {
        setCurrentView('login');
        setInWorkspace(false);
        return;
      }
      if (nextView === 'admin' && user.role !== 'ADMIN') {
        setCurrentView('dashboard');
        setInWorkspace(true);
        return;
      }
      setCurrentView(nextView);
      setInWorkspace(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nextView === 'home' || nextView === 'about' || nextView === 'login' || nextView === 'register') {
      setInWorkspace(false);
    }
    setCurrentView(nextView);
    if (nextView !== 'discussion') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAuthSuccess = (payload: {
    user: AuthUser;
    profile: NetworkMember;
    unreadNotifications: number;
  }) => {
    setUser(payload.user);
    setProfile(payload.profile);
    setUnreadNotifications(payload.unreadNotifications);
    wsClient.reconnectWithSession();
    setInWorkspace(true);
    setCurrentView('dashboard');
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    wsClient.disconnect();
    setUser(null);
    setProfile(null);
    setUnreadNotifications(0);
    setInWorkspace(false);
    setCurrentView('home');
  };

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-[#F6F3EC] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-mono text-[#5E5C54]">
          <span className="w-6 h-6 bg-[#171916] text-[#F6F3EC] flex items-center justify-center text-[10px] font-bold">
            L3
          </span>
          <span>Loading L33TL3G10N...</span>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    switch (currentView) {
      case 'home':
        return <LandingView user={user} onNavigate={navigate} />;
      case 'about':
        return <AboutView onNavigate={navigate} />;
      case 'login':
        return <AuthView mode="login" onSwitchMode={navigate} onSuccess={handleAuthSuccess} />;
      case 'register':
        return <AuthView mode="register" onSwitchMode={navigate} onSuccess={handleAuthSuccess} />;
      case 'dashboard':
        return user ? (
          <DashboardView user={user} profile={profile} onNavigate={navigate} />
        ) : (
          <AuthView mode="login" onSwitchMode={navigate} onSuccess={handleAuthSuccess} />
        );
      case 'resources':
        return <ResourcesView user={user} onNavigate={navigate} />;
      case 'notices':
        return <NoticesView user={user} />;
      case 'events':
        return (
          <EventsView
            user={user}
            mode="all"
            onNavigate={navigate}
            onRefreshNotifications={refreshSession}
          />
        );
      case 'registrations':
        return user ? (
          <EventsView
            user={user}
            mode="registrations"
            onNavigate={navigate}
            onRefreshNotifications={refreshSession}
          />
        ) : (
          <AuthView mode="login" onSwitchMode={navigate} onSuccess={handleAuthSuccess} />
        );
      case 'network':
        return <NetworkView user={user} />;
      case 'projects':
        return (
          <ProjectsView
            user={user}
            profile={profile}
            mode="discover"
            focusProjectId={focusProjectId}
            onClearFocusProject={() => setFocusProjectId(null)}
            onNavigate={navigate}
            onRefreshNotifications={refreshSession}
          />
        );
      case 'applications':
        return user ? (
          <ProjectsView
            user={user}
            profile={profile}
            mode="applications"
            onNavigate={navigate}
            onRefreshNotifications={refreshSession}
          />
        ) : (
          <AuthView mode="login" onSwitchMode={navigate} onSuccess={handleAuthSuccess} />
        );
      case 'discussion':
        return (
          <DiscussionView
            user={user}
            onNavigate={navigate}
            embeddedInWorkspace={Boolean(user && inWorkspace)}
          />
        );
      case 'leaderboard':
        return <LeaderboardView user={user} onNavigate={navigate} />;
      case 'profile':
        return user && profile ? (
          <ProfileView
            profile={profile}
            onUpdated={(next) => {
              setProfile(next);
              setUser((prev) => (prev ? { ...prev, fullName: next.fullName } : prev));
            }}
          />
        ) : (
          <AuthView mode="login" onSwitchMode={navigate} onSuccess={handleAuthSuccess} />
        );
      case 'admin':
        return user?.role === 'ADMIN' ? (
          <AdminView />
        ) : (
          <DashboardView user={user!} profile={profile} onNavigate={navigate} />
        );
      default:
        return <LandingView user={user} onNavigate={navigate} />;
    }
  };

  const pageBody =
    currentView === 'discussion' ? (
      renderPage()
    ) : (
      <PageTransition viewKey={currentView}>{renderPage()}</PageTransition>
    );

  return (
    <MotionConfig reducedMotion="user">
      {user && inWorkspace ? (
        <WorkspaceShell
          currentView={currentView}
          user={user}
          unreadNotifications={unreadNotifications}
          onRefreshNotifications={refreshSession}
          onNavigate={navigate}
          onLogout={handleLogout}
        >
          {pageBody}
        </WorkspaceShell>
      ) : (
        <PublicShell currentView={currentView} user={user} onNavigate={navigate}>
          {pageBody}
        </PublicShell>
      )}

      {/* Real-time WebSocket Toast Notification */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="fixed bottom-5 right-5 z-[80] max-w-sm w-[calc(100vw-2.5rem)] bg-[#171916] text-[#F6F3EC] border border-[#D94E28] p-4 shadow-2xl space-y-2"
            role="status"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D94E28]">
                <Bell className="w-3.5 h-3.5" />
                <span>Live Alert</span>
              </div>
              <button
                type="button"
                onClick={() => setLiveToast(null)}
                className="text-[#E9E3D8]/60 hover:text-white cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="font-display text-sm font-bold leading-snug">{liveToast.title}</p>
            <p className="text-xs text-[#E9E3D8]/80 leading-relaxed">{liveToast.message}</p>
            {liveToast.linkRoute && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const route = liveToast.linkRoute as AppView;
                    setLiveToast(null);
                    navigate(VALID_VIEWS.has(route) ? route : 'dashboard');
                  }}
                  className="text-xs font-semibold text-[#D94E28] hover:underline cursor-pointer"
                >
                  Review now
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
