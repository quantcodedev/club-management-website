import React, { useState } from 'react';
import { Check, Lock, Save } from 'lucide-react';
import { api } from '../services/api';
import type { NetworkMember, SocialLinkItem } from '../types';

const DOMAIN_OPTIONS = [
  'Artificial Intelligence',
  'Machine Learning',
  'Web Development',
  'App Development',
  'Cybersecurity',
  'Data Science',
  'Cloud Computing',
  'Robotics',
  'Blockchain',
  'Competitive Programming',
];

const ALL_PLATFORMS: Array<{ key: SocialLinkItem['platform']; label: string; placeholder: string }> = [
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/username' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username' },
  { key: 'portfolio', label: 'Personal Portfolio', placeholder: 'https://yourdomain.dev' },
  { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/handle' },
  { key: 'telegram', label: 'Telegram', placeholder: 'https://t.me/username' },
  { key: 'discord', label: 'Discord Username / URL', placeholder: 'username#0000 or URL' },
  { key: 'reddit', label: 'Reddit', placeholder: 'https://reddit.com/u/username' },
  { key: 'website', label: 'Other Website', placeholder: 'https://example.org' },
  { key: 'email', label: 'Public Contact Email (Optional)', placeholder: 'contact@example.edu' },
];

export function ProfileView({
  profile,
  onUpdated,
}: {
  profile: NetworkMember;
  onUpdated: (next: NetworkMember) => void;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [bio, setBio] = useState(profile.bio);
  const [branch, setBranch] = useState(profile.branch);
  const [semester, setSemester] = useState(profile.semester);
  const [expertise, setExpertise] = useState(profile.expertise);
  const [currentActivities, setCurrentActivities] = useState(profile.currentActivities);
  const [skillsText, setSkillsText] = useState(profile.skills.join(', '));
  const [interestsText, setInterestsText] = useState(profile.interests.join(', '));
  const [technicalDomains, setTechnicalDomains] = useState<string[]>(profile.technicalDomains);
  const [profileVisibility, setProfileVisibility] = useState<'PUBLIC' | 'MEMBERS' | 'PRIVATE'>(
    profile.profileVisibility
  );
  const [showEmail, setShowEmail] = useState(profile.showEmail);

  const initialLinksMap = new Map(profile.socialLinks.map((s) => [s.platform, s]));
  const [linksState, setLinksState] = useState<Record<string, { value: string; isVisible: boolean }>>(() => {
    const obj: Record<string, { value: string; isVisible: boolean }> = {};
    for (const p of ALL_PLATFORMS) {
      const existing = initialLinksMap.get(p.key);
      obj[p.key] = {
        value: existing?.value || '',
        isVisible: existing?.isVisible !== false,
      };
    }
    return obj;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const toggleDomain = (d: string) => {
    setTechnicalDomains((prev) => (prev.includes(d) ? prev.filter((item) => item !== d) : [...prev, d]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedNotice(false);
    try {
      const socialLinks = ALL_PLATFORMS.map((p) => ({
        platform: p.key,
        value: linksState[p.key]?.value || '',
        isVisible: linksState[p.key]?.isVisible !== false,
      }));

      const res = await api.updateProfile({
        fullName,
        bio,
        branch,
        semester,
        expertise,
        currentActivities,
        skills: skillsText,
        interests: interestsText,
        technicalDomains,
        profileVisibility,
        showEmail,
        socialLinks,
      });
      onUpdated(res.profile);
      setSavedNotice(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-4xl">
      <div className="border-b border-[#DDD6C8] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Member Record</p>
          <h2 className="font-display text-2xl font-bold text-[#171916]">My Profile &amp; Privacy Controls</h2>
          <p className="text-sm text-[#5E5C54] mt-1">
            Your academic profile powers the Student Network Directory. Toggle visibility rules below.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#171916] text-[#F6F3EC] text-sm font-semibold hover:bg-[#D94E28] transition-colors disabled:opacity-60 cursor-pointer shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Profile'}</span>
        </button>
      </div>

      {error && <div className="p-3.5 border border-[#D94E28] bg-[#D94E28]/10 text-sm text-[#B83A18]">{error}</div>}
      {savedNotice && (
        <div className="p-3.5 border border-[#5D6939] bg-[#A7B477]/20 text-sm text-[#171916] flex items-center gap-2">
          <Check className="w-4 h-4 text-[#5D6939]" />
          <span>Profile and privacy preferences updated.</span>
        </div>
      )}

      {/* Academic & Identity */}
      <section className="bg-[#FAF8F4] border border-[#DDD6C8] p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#171916]">Academic &amp; Technical Profile</h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Branch</label>
            <input
              type="text"
              required
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Biography</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Summarize your technical focus and what you enjoy building..."
            className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
              Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="TypeScript, Node.js, MySQL, Python"
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
              Interests (comma-separated)
            </label>
            <input
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Distributed Systems, AppSec, Robotics"
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Area of Expertise</label>
            <input
              type="text"
              value={expertise}
              onChange={(e) => setExpertise(e.target.value)}
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Current Activities</label>
            <input
              type="text"
              value={currentActivities}
              onChange={(e) => setCurrentActivities(e.target.value)}
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase text-[#5E5C54] mb-2">Technical Domains</p>
          <div className="flex flex-wrap gap-2">
            {DOMAIN_OPTIONS.map((d) => {
              const selected = technicalDomains.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDomain(d)}
                  className={`px-3 py-1.5 text-xs font-medium border cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#171916] text-[#F6F3EC] border-[#171916]'
                      : 'bg-[#F6F3EC] text-[#5E5C54] border-[#DDD6C8] hover:border-[#171916]'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Privacy Controls */}
      <section className="bg-[#FAF8F4] border border-[#DDD6C8] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#B83A18]" />
          <h3 className="font-display text-lg font-semibold text-[#171916]">Privacy &amp; Visibility Rules</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
              Directory Profile Visibility
            </label>
            <select
              value={profileVisibility}
              onChange={(e) => setProfileVisibility(e.target.value as any)}
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
            >
              <option value="PUBLIC">Public (visible to visitors &amp; members)</option>
              <option value="MEMBERS">Members Only (signed-in club students)</option>
              <option value="PRIVATE">Private (hidden from Network directory)</option>
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 text-sm text-[#171916] cursor-pointer">
              <input
                type="checkbox"
                checked={showEmail}
                onChange={(e) => setShowEmail(e.target.checked)}
                className="accent-[#D94E28]"
              />
              <span>Display my account email on my network profile</span>
            </label>
          </div>
        </div>
      </section>

      {/* Social & Professional Links */}
      <section className="bg-[#FAF8F4] border border-[#DDD6C8] p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#171916]">Social &amp; Professional Links</h3>
        <div className="space-y-3">
          {ALL_PLATFORMS.map((p) => (
            <div key={p.key} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <label className="sm:col-span-3 text-xs font-semibold text-[#5E5C54]">{p.label}</label>
              <input
                type="text"
                value={linksState[p.key]?.value || ''}
                onChange={(e) =>
                  setLinksState((prev) => ({
                    ...prev,
                    [p.key]: { ...prev[p.key], value: e.target.value },
                  }))
                }
                placeholder={p.placeholder}
                className="sm:col-span-7 px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
              />
              <label className="sm:col-span-2 flex items-center gap-2 text-xs text-[#5E5C54] cursor-pointer">
                <input
                  type="checkbox"
                  checked={linksState[p.key]?.isVisible !== false}
                  onChange={(e) =>
                    setLinksState((prev) => ({
                      ...prev,
                      [p.key]: { ...prev[p.key], isVisible: e.target.checked },
                    }))
                  }
                  className="accent-[#D94E28]"
                />
                <span>Public</span>
              </label>
            </div>
          ))}
        </div>
      </section>
    </form>
  );
}
