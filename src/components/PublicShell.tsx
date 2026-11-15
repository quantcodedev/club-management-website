import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView, AuthUser } from '../types';

interface PublicShellProps {
  currentView: AppView;
  user: AuthUser | null;
  onNavigate: (view: AppView) => void;
  children: React.ReactNode;
}

const PUBLIC_LINKS: Array<{ view: AppView; label: string }> = [
  { view: 'events', label: 'Events' },
  { view: 'resources', label: 'Resources' },
  { view: 'notices', label: 'Notices' },
  { view: 'network', label: 'Network' },
  { view: 'projects', label: 'Projects' },
];

export function PublicShell({ currentView, user, onNavigate, children }: PublicShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F3EC] text-[#171916]">
      <header className="sticky top-0 z-40 bg-[#F6F3EC]/95 backdrop-blur-sm border-b border-[#DDD6C8]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="font-display text-lg font-bold tracking-tight text-[#171916] hover:text-[#D94E28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            L33TL3G10N
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {PUBLIC_LINKS.map((link) => {
              const active = currentView === link.view;
              return (
                <button
                  key={link.view}
                  type="button"
                  onClick={() => handleNav(link.view)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#171916] border-b-2 border-[#D94E28]'
                      : 'text-[#5E5C54] hover:text-[#171916]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav(user ? 'dashboard' : 'login')}
              className="px-4 py-2 text-sm font-medium bg-[#171916] text-[#F6F3EC] hover:bg-[#D94E28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Open Workspace' : 'Member Login'}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden p-2 text-[#171916] hover:bg-[#E9E3D8] cursor-pointer"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[#DDD6C8] bg-[#FAF8F4] px-6 py-4 space-y-2">
            {PUBLIC_LINKS.map((link) => (
              <button
                key={link.view}
                type="button"
                onClick={() => handleNav(link.view)}
                className={`block w-full text-left py-2.5 text-sm font-medium ${
                  currentView === link.view ? 'text-[#D94E28]' : 'text-[#171916]'
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('about')}
              className="block w-full text-left py-2.5 text-sm font-medium text-[#5E5C54]"
            >
              About the Club
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#DDD6C8] bg-[#EFEAE0] text-[#171916]">
        <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <p className="font-display text-lg font-bold tracking-tight">L33TL3G10N</p>
            <p className="text-sm text-[#5E5C54] max-w-sm leading-relaxed">
              University Technology Club Platform centralizing verified academic archives, technical workshops,
              official announcements, peer networking, and collaborative student engineering teams.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#5E5C54]">Platform</p>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#D94E28] cursor-pointer">
                  About the Club
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('events')} className="hover:text-[#D94E28] cursor-pointer">
                  Technical Events
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('resources')} className="hover:text-[#D94E28] cursor-pointer">
                  Academic Archive
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('notices')} className="hover:text-[#D94E28] cursor-pointer">
                  Notice Board
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#5E5C54]">Community</p>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('network')} className="hover:text-[#D94E28] cursor-pointer">
                  Member Network Directory
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('projects')} className="hover:text-[#D94E28] cursor-pointer">
                  Project Showcase &amp; Recruitment
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(user ? 'dashboard' : 'register')}
                  className="hover:text-[#D94E28] cursor-pointer"
                >
                  {user ? 'Student Dashboard' : 'Join L33TL3G10N'}
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#DDD6C8]">
          <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5E5C54]">
            <span>L33TL3G10N Student Technology Club</span>
            <span>Built for campus engineering communities</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
