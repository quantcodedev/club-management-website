import React, { useEffect, useState } from 'react';
import { PublicShell } from './components/PublicShell';
import { WorkspaceShell } from './components/WorkspaceShell';
import { api } from './services/api';
import type { AppView, AuthUser, NetworkMember } from './types';
import { AboutView } from './views/AboutView';
import { AdminView } from './views/AdminView';
import { AuthView } from './views/AuthView';
import { DashboardView } from './views/DashboardView';
import { EventsView } from './views/EventsView';
import { LandingView } from './views/LandingView';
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

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<NetworkMember | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [inWorkspace, setInWorkspace] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);

  const refreshSession = async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      setProfile(res.profile);
      setUnreadNotifications(res.unreadNotifications);
    } catch {
      setUser(null);
      setProfile(null);
      setUnreadNotifications(0);
    } finally {
      setBootstrapping(false);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  const navigate = (nextView: AppView) => {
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
      return;
    }

    if (nextView === 'home' || nextView === 'about' || nextView === 'login' || nextView === 'register') {
      setInWorkspace(false);
    }
    setCurrentView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (payload: {
    user: AuthUser;
    profile: NetworkMember;
    unreadNotifications: number;
  }) => {
    setUser(payload.user);
    setProfile(payload.profile);
    setUnreadNotifications(payload.unreadNotifications);
    setInWorkspace(true);
    setCurrentView('dashboard');
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
    setProfile(null);
    setUnreadNotifications(0);
    setInWorkspace(false);
    setCurrentView('home');
  };

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-[#F6F3EC] flex items-center justify-center text-sm text-[#5E5C54]">
        Loading L33TL3G10N...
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

  if (user && inWorkspace) {
    return (
      <WorkspaceShell
        currentView={currentView}
        user={user}
        unreadNotifications={unreadNotifications}
        onRefreshNotifications={refreshSession}
        onNavigate={navigate}
        onLogout={handleLogout}
      >
        {renderPage()}
      </WorkspaceShell>
    );
  }

  return (
    <PublicShell currentView={currentView} user={user} onNavigate={navigate}>
      {renderPage()}
    </PublicShell>
  );
}
