import React from 'react';
import { ArrowRight, BookOpen, Cpu, Lock, Users } from 'lucide-react';
import type { AppView } from '../types';

export function AboutView({ onNavigate }: { onNavigate: (view: AppView) => void }) {
  const pillars = [
    {
      index: '01',
      icon: BookOpen,
      title: 'Verified Academic Archive',
      desc: 'Previous-year question papers, lab manuals, and annotated study guides organized by semester and subject—replacing scattered messaging threads.',
    },
    {
      index: '02',
      icon: Cpu,
      title: 'Project Incubation & Team Recruitment',
      desc: 'Students publish live technical builds, declare required engineering roles, review incoming applications, and assemble multidisciplinary teams.',
    },
    {
      index: '03',
      icon: Users,
      title: 'Consent-First Member Network',
      desc: 'Discover peers across Computer Science, ECE, IT, and Data Science with granular visibility controls over contact details and social links.',
    },
    {
      index: '04',
      icon: Lock,
      title: 'Structured Club Governance',
      desc: 'Role-based administrative workflows for workshop capacity enforcement, official notices, resource moderation, and audit logging.',
    },
  ];

  const chapters = [
    'Systems & Backend Engineering',
    'Artificial Intelligence & Applied ML',
    'Cybersecurity & CTF Operations',
    'Robotics & Embedded Firmware',
    'Competitive Programming',
    'Cloud & Distributed Infrastructure',
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-16 space-y-16">
      <section className="max-w-3xl space-y-5">
        <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Club Charter</p>
        <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-[#171916] text-balance">
          A centralized engineering guild built for university technologists.
        </h1>
        <p className="text-base md:text-lg text-[#5E5C54] leading-relaxed">
          L33TL3G10N unifies campus technical culture under one durable platform: open academic preparation materials,
          disciplined project collaboration, hands-on workshops, and transparent peer discovery.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-[#DDD6C8] pt-12">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.index} className="bg-[#FAF8F4] border border-[#DDD6C8] p-7 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#5E5C54]">{p.index}</span>
                <Icon className="w-5 h-5 text-[#D94E28]" />
              </div>
              <h2 className="font-display text-xl font-semibold text-[#171916]">{p.title}</h2>
              <p className="text-sm text-[#5E5C54] leading-relaxed">{p.desc}</p>
            </div>
          );
        })}
      </section>

      <section className="bg-[#EFEAE0] border border-[#DDD6C8] p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-3">
          <p className="text-xs font-mono uppercase tracking-widest text-[#5D6939]">Active Chapters</p>
          <h2 className="font-display text-2xl font-bold text-[#171916]">Six technical focus tracks</h2>
          <p className="text-sm text-[#5E5C54] leading-relaxed">
            Every chapter hosts peer code reviews, semester study sessions, and collaborative hardware or software builds.
          </p>
        </div>
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {chapters.map((chapter, idx) => (
            <div key={chapter} className="bg-[#FAF8F4] border border-[#DDD6C8] px-4 py-3.5 flex items-center justify-between">
              <span className="text-sm font-medium text-[#171916]">{chapter}</span>
              <span className="font-mono text-xs text-[#5E5C54]">0{idx + 1}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-[#DDD6C8] pt-10">
        <div>
          <h3 className="font-display text-xl font-semibold text-[#171916]">Ready to participate?</h3>
          <p className="text-sm text-[#5E5C54]">Create a student account to download study materials and join project teams.</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D94E28] text-[#FAF8F4] text-sm font-medium hover:bg-[#B83A18] transition-colors cursor-pointer"
        >
          <span>Create Student Account</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}
