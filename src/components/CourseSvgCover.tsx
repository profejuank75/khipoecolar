import React from 'react';
import { SubjectIllustrationType } from '../types/education';

interface CourseSvgCoverProps {
  illustrationType: SubjectIllustrationType;
  courseOrder: number;
  subjectTitle: string;
  courseLabel: string;
}

const COMPUTING_PALETTES = [
  { bg1: '#0284c7', bg2: '#0369a1', accent: '#bae6fd', soft: '#38bdf8' },
  { bg1: '#0d9488', bg2: '#0f766e', accent: '#99f6e4', soft: '#2dd4bf' },
  { bg1: '#2563eb', bg2: '#1d4ed8', accent: '#bfdbfe', soft: '#60a5fa' },
  { bg1: '#4f46e5', bg2: '#4338ca', accent: '#c7d2fe', soft: '#818cf8' },
  { bg1: '#0891b2', bg2: '#0e7490', accent: '#a5f3fc', soft: '#22d3ee' },
  { bg1: '#059669', bg2: '#047857', accent: '#a7f3d0', soft: '#34d399' },
  { bg1: '#0369a1', bg2: '#1e3a8a', accent: '#bae6fd', soft: '#38bdf8' },
];

const ROBOTICS_PALETTES = [
  { bg1: '#1e293b', bg2: '#0f172a', accent: '#38bdf8', soft: '#f59e0b' },
  { bg1: '#1e3a8a', bg2: '#172554', accent: '#60a5fa', soft: '#2dd4bf' },
  { bg1: '#312e81', bg2: '#1e1b4b', accent: '#a5b4fc', soft: '#38bdf8' },
  { bg1: '#0f172a', bg2: '#1e293b', accent: '#22d3ee', soft: '#fbbf24' },
  { bg1: '#1d4ed8', bg2: '#0f172a', accent: '#93c5fd', soft: '#34d399' },
  { bg1: '#0f766e', bg2: '#0f172a', accent: '#5eead4', soft: '#f59e0b' },
];

export const CourseSvgCover: React.FC<CourseSvgCoverProps> = ({
  illustrationType,
  courseOrder,
  subjectTitle,
  courseLabel,
}) => {
  const renderArtwork = () => {
    if (illustrationType === 'computacion') {
      const pal = COMPUTING_PALETTES[(courseOrder - 1) % COMPUTING_PALETTES.length];
      const variant = (courseOrder - 1) % 4;
      return (
        <svg
          viewBox="0 0 320 180"
          className="w-full h-full object-cover"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`comp-grad-${courseOrder}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={pal.bg1} />
              <stop offset="100%" stopColor={pal.bg2} />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill={`url(#comp-grad-${courseOrder})`} />
          {/* Subtle geometric diagonal facets */}
          <polygon points="0,0 190,0 120,180 0,180" fill="#ffffff" fillOpacity="0.06" />
          <polygon points="180,0 320,0 320,115 235,180" fill="#000000" fillOpacity="0.08" />

          {variant === 0 && (
            /* Workstation Monitor & Keyboard */
            <g transform="translate(86, 22)">
              <rect x="8" y="6" width="132" height="84" rx="8" fill="#0f172a" fillOpacity="0.85" stroke={pal.accent} strokeWidth="2" />
              <rect x="16" y="14" width="116" height="62" rx="4" fill="#1e293b" />
              <rect x="24" y="24" width="44" height="6" rx="3" fill={pal.soft} />
              <rect x="24" y="36" width="84" height="5" rx="2.5" fill={pal.accent} fillOpacity="0.85" />
              <rect x="24" y="46" width="66" height="5" rx="2.5" fill={pal.accent} fillOpacity="0.6" />
              <rect x="24" y="56" width="96" height="5" rx="2.5" fill={pal.soft} fillOpacity="0.7" />
              <rect x="64" y="90" width="20" height="10" fill={pal.accent} fillOpacity="0.8" />
              <rect x="46" y="100" width="56" height="5" rx="2.5" fill={pal.accent} />
            </g>
          )}

          {variant === 1 && (
            /* Visual Code & Logic Blocks */
            <g transform="translate(66, 20)">
              <rect x="0" y="12" width="188" height="92" rx="10" fill="#0f172a" fillOpacity="0.82" stroke={pal.accent} strokeWidth="1.8" />
              <circle cx="16" cy="26" r="3.5" fill="#fb7185" />
              <circle cx="28" cy="26" r="3.5" fill="#fbbf24" />
              <circle cx="40" cy="26" r="3.5" fill="#34d399" />
              <rect x="16" y="42" width="56" height="10" rx="4" fill={pal.soft} />
              <rect x="78" y="42" width="42" height="10" rx="4" fill="#ffffff" fillOpacity="0.85" />
              <rect x="28" y="58" width="90" height="10" rx="4" fill={pal.accent} />
              <rect x="28" y="74" width="64" height="10" rx="4" fill={pal.soft} fillOpacity="0.75" />
              <rect x="98" y="74" width="52" height="10" rx="4" fill="#ffffff" fillOpacity="0.55" />
            </g>
          )}

          {variant === 2 && (
            /* Cloud & Connected Nodes */
            <g transform="translate(70, 18)">
              <line x1="36" y1="68" x2="92" y2="34" stroke={pal.accent} strokeWidth="2.2" strokeOpacity="0.75" />
              <line x1="92" y1="34" x2="148" y2="66" stroke={pal.accent} strokeWidth="2.2" strokeOpacity="0.75" />
              <line x1="36" y1="68" x2="92" y2="96" stroke={pal.accent} strokeWidth="2.2" strokeOpacity="0.75" />
              <line x1="148" y1="66" x2="92" y2="96" stroke={pal.accent} strokeWidth="2.2" strokeOpacity="0.75" />
              <circle cx="92" cy="34" r="16" fill="#0f172a" fillOpacity="0.85" stroke={pal.accent} strokeWidth="2" />
              <circle cx="36" cy="68" r="13" fill="#0f172a" fillOpacity="0.85" stroke={pal.soft} strokeWidth="2" />
              <circle cx="148" cy="66" r="13" fill="#0f172a" fillOpacity="0.85" stroke={pal.soft} strokeWidth="2" />
              <circle cx="92" cy="96" r="14" fill="#0f172a" fillOpacity="0.85" stroke={pal.accent} strokeWidth="2" />
              <circle cx="92" cy="34" r="5" fill={pal.soft} />
              <circle cx="36" cy="68" r="4" fill={pal.accent} />
              <circle cx="148" cy="66" r="4" fill={pal.accent} />
              <circle cx="92" cy="96" r="4.5" fill={pal.soft} />
            </g>
          )}

          {variant === 3 && (
            /* Laptop & Binary Matrix */
            <g transform="translate(74, 20)">
              <rect x="20" y="10" width="132" height="78" rx="6" fill="#0f172a" fillOpacity="0.85" stroke={pal.accent} strokeWidth="2" />
              <text x="36" y="38" fill={pal.accent} fontSize="14" fontFamily="monospace" fontWeight="bold">0101 1010</text>
              <text x="36" y="58" fill={pal.soft} fontSize="14" fontFamily="monospace" fontWeight="bold">1100 0011</text>
              <text x="36" y="76" fill="#ffffff" fillOpacity="0.8" fontSize="12" fontFamily="monospace">if (ok) run()</text>
              <path d="M6,90 L166,90 L156,102 L16,102 Z" fill={pal.accent} fillOpacity="0.9" />
            </g>
          )}
        </svg>
      );
    }

    if (illustrationType === 'robotica') {
      const pal = ROBOTICS_PALETTES[Math.max(0, courseOrder - 8) % ROBOTICS_PALETTES.length];
      const variant = Math.max(0, courseOrder - 8) % 3;
      return (
        <svg
          viewBox="0 0 320 180"
          className="w-full h-full object-cover"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`rob-grad-${courseOrder}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={pal.bg1} />
              <stop offset="100%" stopColor={pal.bg2} />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill={`url(#rob-grad-${courseOrder})`} />
          {/* Engineering blueprint grid lines */}
          <g stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1">
            <line x1="0" y1="40" x2="320" y2="40" />
            <line x1="0" y1="80" x2="320" y2="80" />
            <line x1="0" y1="120" x2="320" y2="120" />
            <line x1="80" y1="0" x2="80" y2="180" />
            <line x1="160" y1="0" x2="160" y2="180" />
            <line x1="240" y1="0" x2="240" y2="180" />
          </g>
          <polygon points="195,0 320,0 320,180 120,180" fill="#ffffff" fillOpacity="0.04" />

          {variant === 0 && (
            /* Autonomous Robot / Rover Head & Ultrasonic Eyes */
            <g transform="translate(95, 18)">
              <line x1="65" y1="0" x2="65" y2="18" stroke={pal.soft} strokeWidth="3" />
              <circle cx="65" cy="4" r="5" fill={pal.soft} />
              <rect x="20" y="18" width="90" height="68" rx="14" fill="#1e293b" stroke={pal.accent} strokeWidth="2.5" />
              <rect x="32" y="34" width="66" height="26" rx="8" fill="#0f172a" />
              <circle cx="49" cy="47" r="7" fill={pal.accent} />
              <circle cx="81" cy="47" r="7" fill={pal.accent} />
              <rect x="44" y="68" width="42" height="6" rx="3" fill={pal.soft} />
              <rect x="34" y="88" width="62" height="14" rx="4" fill={pal.accent} fillOpacity="0.25" stroke={pal.accent} strokeWidth="1.5" />
            </g>
          )}

          {variant === 1 && (
            /* Microcontroller PCB & Circuit Traces */
            <g transform="translate(76, 18)">
              <g stroke={pal.accent} strokeWidth="2" strokeOpacity="0.7" fill="none">
                <path d="M12,30 L48,30 L48,44" />
                <path d="M12,56 L48,56" />
                <path d="M12,82 L48,82 L48,68" />
                <path d="M156,30 L120,30 L120,44" />
                <path d="M156,56 L120,56" />
                <path d="M156,82 L120,82 L120,68" />
              </g>
              <rect x="48" y="22" width="72" height="72" rx="10" fill="#0f172a" stroke={pal.accent} strokeWidth="2.5" />
              <rect x="62" y="36" width="44" height="44" rx="5" fill="#1e293b" stroke={pal.soft} strokeWidth="1.8" />
              <circle cx="84" cy="58" r="8" fill={pal.soft} />
              <circle cx="12" cy="30" r="4" fill={pal.soft} />
              <circle cx="12" cy="56" r="4" fill={pal.accent} />
              <circle cx="12" cy="82" r="4" fill={pal.soft} />
              <circle cx="156" cy="30" r="4" fill={pal.soft} />
              <circle cx="156" cy="56" r="4" fill={pal.accent} />
              <circle cx="156" cy="82" r="4" fill={pal.soft} />
            </g>
          )}

          {variant === 2 && (
            /* Articulated Robotic Arm & Gears */
            <g transform="translate(78, 16)">
              <rect x="26" y="92" width="60" height="14" rx="4" fill={pal.accent} fillOpacity="0.85" />
              <line x1="56" y1="92" x2="88" y2="44" stroke={pal.accent} strokeWidth="10" strokeLinecap="round" />
              <line x1="88" y1="44" x2="142" y2="54" stroke={pal.soft} strokeWidth="8" strokeLinecap="round" />
              <circle cx="56" cy="92" r="9" fill="#0f172a" stroke={pal.soft} strokeWidth="2.5" />
              <circle cx="88" cy="44" r="10" fill="#0f172a" stroke={pal.accent} strokeWidth="2.5" />
              <path d="M142,46 L158,38 M142,62 L158,70" stroke={pal.accent} strokeWidth="3.5" strokeLinecap="round" />
              {/* Gear circle */}
              <circle cx="144" cy="24" r="14" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="4" strokeDasharray="5 4" />
            </g>
          )}
        </svg>
      );
    }

    // General academic subject SVG
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full object-cover" aria-hidden="true">
        <rect width="320" height="180" fill="#1e3a8a" />
        <polygon points="0,0 200,0 130,180 0,180" fill="#ffffff" fillOpacity="0.06" />
        <circle cx="160" cy="70" r="34" fill="#0f172a" fillOpacity="0.4" stroke="#93c5fd" strokeWidth="2" />
        <rect x="142" y="56" width="36" height="28" rx="4" fill="#bfdbfe" fillOpacity="0.9" />
      </svg>
    );
  };

  return (
    <div className="relative h-36 sm:h-40 w-full overflow-hidden bg-slate-900 select-none">
      {renderArtwork()}
      {/* Measured readability scrim matching screenshot layout */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
      <div className="absolute bottom-3 left-4 right-4 text-white">
        <h3 className="text-base font-semibold tracking-tight leading-snug truncate">
          {subjectTitle}
        </h3>
        <p className="text-xs text-slate-200 truncate mt-0.5">{courseLabel}</p>
      </div>
    </div>
  );
};
