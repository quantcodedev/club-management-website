import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';

export const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

export function PageTransition({
  viewKey,
  children,
  className = '',
}: {
  viewKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      key={viewKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = '',
  y = 18,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: delay,
            staggerChildren: 0.06,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.36, ease: EDITORIAL_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedModal({
  open,
  onClose,
  children,
  maxWidthClass = 'max-w-xl',
  zIndexClass = 'z-50',
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className={`fixed inset-0 ${zIndexClass} bg-[#131411]/60 backdrop-blur-[2px] flex items-center justify-center p-4`}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            onClick={(e) => e.stopPropagation()}
            className={`bg-[#FAF8F4] border border-[#171916] ${maxWidthClass} w-full max-h-[92vh] overflow-y-auto shadow-2xl`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AnimatedCounter({
  value,
  suffix = '',
  className = '',
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    const start = performance.now();
    const duration = 520;
    const from = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, inView]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {display}
      {suffix}
    </span>
  );
}

export function getProjectCoverSrc(category: string, title = ''): string {
  const hay = `${category} ${title}`.toLowerCase();
  if (
    hay.includes('robot') ||
    hay.includes('iot') ||
    hay.includes('hardware') ||
    hay.includes('drone') ||
    hay.includes('embedded')
  ) {
    return '/images/project_robotics_rover.jpg';
  }
  if (
    hay.includes('security') ||
    hay.includes('cyber') ||
    hay.includes('ctf') ||
    hay.includes('network') ||
    hay.includes('blockchain') ||
    hay.includes('cloud') ||
    hay.includes('systems')
  ) {
    return '/images/project_security_terminal.jpg';
  }
  return '/images/project_ai_lab.jpg';
}

export function ProjectCoverImage({
  category,
  title,
  className = 'h-40',
}: {
  category: string;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = getProjectCoverSrc(category, title);

  if (failed) {
    return (
      <div
        className={`relative w-full ${className} bg-[#171916] flex items-end p-4 overflow-hidden`}
      >
        <span className="font-mono text-[11px] uppercase tracking-widest text-[#A7B477]">
          {category}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative w-full ${className} overflow-hidden bg-[#171916]`}>
      <img
        src={src}
        alt={`${title} — ${category} project showcase`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#131411]/75 via-[#131411]/15 to-transparent"
        aria-hidden="true"
      />
    </div>
  );
}
