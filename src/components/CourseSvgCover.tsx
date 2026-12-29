import React, { useId } from 'react';
import { SubjectIllustrationType } from '../types/education';

export type SubjectVisualTheme =
  | 'computacion'
  | 'robotica'
  | 'matematica'
  | 'fisica'
  | 'quimica'
  | 'biologia'
  | 'ciencias'
  | 'lengua'
  | 'lectura'
  | 'ingles'
  | 'historia'
  | 'sociales'
  | 'filosofia'
  | 'ciudadania'
  | 'educacion_fisica'
  | 'eca'
  | 'emprendimiento'
  | 'orientacion'
  | 'acompanamiento'
  | 'general';

interface CourseSvgCoverProps {
  illustrationType: SubjectIllustrationType;
  courseOrder: number;
  subjectTitle: string;
  courseLabel: string;
}

interface SubjectSvgIconProps {
  illustrationType?: SubjectIllustrationType;
  subjectTitle: string;
  courseOrder?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

interface Palette {
  bg1: string;
  bg2: string;
  accent: string;
  soft: string;
}

const COMPUTING_PALETTES: Palette[] = [
  { bg1: '#0284c7', bg2: '#0369a1', accent: '#bae6fd', soft: '#38bdf8' },
  { bg1: '#0d9488', bg2: '#0f766e', accent: '#99f6e4', soft: '#2dd4bf' },
  { bg1: '#2563eb', bg2: '#1d4ed8', accent: '#bfdbfe', soft: '#60a5fa' },
  { bg1: '#4f46e5', bg2: '#4338ca', accent: '#c7d2fe', soft: '#818cf8' },
  { bg1: '#0891b2', bg2: '#0e7490', accent: '#a5f3fc', soft: '#22d3ee' },
  { bg1: '#059669', bg2: '#047857', accent: '#a7f3d0', soft: '#34d399' },
  { bg1: '#0369a1', bg2: '#1e3a8a', accent: '#bae6fd', soft: '#38bdf8' },
];

const ROBOTICS_PALETTES: Palette[] = [
  { bg1: '#1e293b', bg2: '#0f172a', accent: '#38bdf8', soft: '#f59e0b' },
  { bg1: '#1e3a8a', bg2: '#172554', accent: '#60a5fa', soft: '#2dd4bf' },
  { bg1: '#312e81', bg2: '#1e1b4b', accent: '#a5b4fc', soft: '#38bdf8' },
  { bg1: '#0f172a', bg2: '#1e293b', accent: '#22d3ee', soft: '#fbbf24' },
  { bg1: '#1d4ed8', bg2: '#0f172a', accent: '#93c5fd', soft: '#34d399' },
  { bg1: '#0f766e', bg2: '#0f172a', accent: '#5eead4', soft: '#f59e0b' },
];

const SUBJECT_PALETTES: Record<Exclude<SubjectVisualTheme, 'computacion' | 'robotica'>, Palette[]> = {
  matematica: [
    { bg1: '#059669', bg2: '#064e3b', accent: '#a7f3d0', soft: '#34d399' },
    { bg1: '#0f766e', bg2: '#134e4a', accent: '#99f6e4', soft: '#2dd4bf' },
    { bg1: '#047857', bg2: '#022c22', accent: '#6ee7b7', soft: '#fbbf24' },
  ],
  fisica: [
    { bg1: '#1d4ed8', bg2: '#0f172a', accent: '#93c5fd', soft: '#22d3ee' },
    { bg1: '#0369a1', bg2: '#172554', accent: '#bae6fd', soft: '#38bdf8' },
  ],
  quimica: [
    { bg1: '#6d28d9', bg2: '#2e1065', accent: '#ddd6fe', soft: '#34d399' },
    { bg1: '#7c3aed', bg2: '#3b0764', accent: '#e9d5ff', soft: '#2dd4bf' },
  ],
  biologia: [
    { bg1: '#15803d', bg2: '#052e16', accent: '#bbf7d0', soft: '#a3e635' },
    { bg1: '#166534', bg2: '#064e3b', accent: '#86efac', soft: '#34d399' },
  ],
  ciencias: [
    { bg1: '#0d9488', bg2: '#042f2e', accent: '#99f6e4', soft: '#4ade80' },
    { bg1: '#0891b2', bg2: '#064e3b', accent: '#a5f3fc', soft: '#34d399' },
  ],
  lengua: [
    { bg1: '#4338ca', bg2: '#1e1b4b', accent: '#c7d2fe', soft: '#fbbf24' },
    { bg1: '#3730a3', bg2: '#172554', accent: '#a5b4fc', soft: '#fcd34d' },
  ],
  lectura: [
    { bg1: '#be123c', bg2: '#4c0519', accent: '#fecdd3', soft: '#fbbf24' },
    { bg1: '#9f1239', bg2: '#450a0a', accent: '#fda4af', soft: '#fde047' },
  ],
  ingles: [
    { bg1: '#0284c7', bg2: '#1e3a8a', accent: '#bae6fd', soft: '#f87171' },
    { bg1: '#2563eb', bg2: '#0c4a6e', accent: '#bfdbfe', soft: '#38bdf8' },
  ],
  historia: [
    { bg1: '#b45309', bg2: '#451a03', accent: '#fde68a', soft: '#fb923c' },
    { bg1: '#92400e', bg2: '#292524', accent: '#fed7aa', soft: '#f59e0b' },
  ],
  sociales: [
    { bg1: '#c2410c', bg2: '#431407', accent: '#fed7aa', soft: '#2dd4bf' },
    { bg1: '#d97706', bg2: '#134e4a', accent: '#fde68a', soft: '#38bdf8' },
  ],
  filosofia: [
    { bg1: '#5b21b6', bg2: '#1e1b4b', accent: '#ddd6fe', soft: '#f59e0b' },
    { bg1: '#4c1d95', bg2: '#0f172a', accent: '#c4b5fd', soft: '#38bdf8' },
  ],
  ciudadania: [
    { bg1: '#1e40af', bg2: '#0f172a', accent: '#bfdbfe', soft: '#2dd4bf' },
    { bg1: '#0369a1', bg2: '#1e293b', accent: '#bae6fd', soft: '#fbbf24' },
  ],
  educacion_fisica: [
    { bg1: '#ea580c', bg2: '#7c2d12', accent: '#fed7aa', soft: '#4ade80' },
    { bg1: '#dc2626', bg2: '#450a0a', accent: '#fecaca', soft: '#fbbf24' },
  ],
  eca: [
    { bg1: '#a21caf', bg2: '#4a044e', accent: '#f5d0fe', soft: '#fbbf24' },
    { bg1: '#c026d3', bg2: '#500724', accent: '#fae8ff', soft: '#38bdf8' },
  ],
  emprendimiento: [
    { bg1: '#d97706', bg2: '#064e3b', accent: '#fde68a', soft: '#34d399' },
    { bg1: '#b45309', bg2: '#0f172a', accent: '#fcd34d', soft: '#38bdf8' },
  ],
  orientacion: [
    { bg1: '#0284c7', bg2: '#312e81', accent: '#bae6fd', soft: '#fbbf24' },
    { bg1: '#0f766e', bg2: '#1e1b4b', accent: '#99f6e4', soft: '#a5b4fc' },
  ],
  acompanamiento: [
    { bg1: '#e11d48', bg2: '#1e3a8a', accent: '#fecdd3', soft: '#7dd3fc' },
    { bg1: '#0284c7', bg2: '#4c0519', accent: '#bae6fd', soft: '#fda4af' },
  ],
  general: [
    { bg1: '#1e3a8a', bg2: '#0f172a', accent: '#bfdbfe', soft: '#38bdf8' },
    { bg1: '#334155', bg2: '#0f172a', accent: '#cbd5e1', soft: '#60a5fa' },
    { bg1: '#0f766e', bg2: '#1e293b', accent: '#99f6e4', soft: '#fbbf24' },
    { bg1: '#4338ca', bg2: '#1e293b', accent: '#c7d2fe', soft: '#2dd4bf' },
  ],
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function resolveSubjectThemeKey(
  subjectTitle: string,
  illustrationType?: SubjectIllustrationType
): SubjectVisualTheme {
  const lower = normalizeText(subjectTitle);

  if (lower.includes('comput') || lower.includes('informatic') || lower.includes('tic')) {
    return 'computacion';
  }
  if (lower.includes('robot') || lower.includes('mecatr') || lower.includes('arduino')) {
    return 'robotica';
  }
  if (lower.includes('acompan')) {
    return 'acompanamiento';
  }
  if (lower.includes('orientac') || lower.includes('vocacion')) {
    return 'orientacion';
  }
  if (lower.includes('emprend') || lower.includes('gestion') || lower.includes('econom')) {
    return 'emprendimiento';
  }
  if (
    lower.includes('artist') ||
    lower.includes('cultura') && lower.includes('educac') ||
    lower === 'eca' ||
    lower.includes('music') ||
    lower.includes('pintur') ||
    lower.includes('dibuj')
  ) {
    return 'eca';
  }
  if (lower.includes('fisic') && (lower.includes('educ') || lower.includes('deport') || lower.includes('recre'))) {
    return 'educacion_fisica';
  }
  if (lower.includes('deport') || lower.includes('cultura fisica')) {
    return 'educacion_fisica';
  }
  if (lower.includes('ciudadan') || lower.includes('civica')) {
    return 'ciudadania';
  }
  if (lower.includes('filosof')) {
    return 'filosofia';
  }
  if (lower.includes('histor')) {
    return 'historia';
  }
  if (lower.includes('social') || lower.includes('geograf')) {
    return 'sociales';
  }
  if (lower.includes('ingl') || lower.includes('english') || lower.includes('idiom')) {
    return 'ingles';
  }
  if (lower.includes('lectur') || lower.includes('animac')) {
    return 'lectura';
  }
  if (lower.includes('lengu') || lower.includes('literat') || lower.includes('comunic')) {
    return 'lengua';
  }
  if (lower.includes('biolog')) {
    return 'biologia';
  }
  if (lower.includes('quim')) {
    return 'quimica';
  }
  if (lower.includes('fisic')) {
    return 'fisica';
  }
  if (lower.includes('cienc') || lower.includes('natur')) {
    return 'ciencias';
  }
  if (
    lower.includes('matemat') ||
    lower.includes('algebr') ||
    lower.includes('geometr') ||
    lower.includes('calcul') ||
    lower.includes('estadist')
  ) {
    return 'matematica';
  }

  if (illustrationType === 'computacion') return 'computacion';
  if (illustrationType === 'robotica') return 'robotica';
  if (illustrationType === 'matematica') return 'matematica';
  if (illustrationType === 'lengua') return 'lengua';
  if (illustrationType === 'ciencias') return 'ciencias';

  return 'general';
}

function getPaletteForTheme(
  theme: SubjectVisualTheme,
  courseOrder: number,
  subjectTitle: string
): Palette {
  if (theme === 'computacion') {
    return COMPUTING_PALETTES[Math.max(0, courseOrder - 1) % COMPUTING_PALETTES.length];
  }
  if (theme === 'robotica') {
    return ROBOTICS_PALETTES[Math.max(0, courseOrder - 8) % ROBOTICS_PALETTES.length];
  }
  const list = SUBJECT_PALETTES[theme];
  const idx = (Math.max(0, courseOrder - 1) + hashString(subjectTitle)) % list.length;
  return list[idx];
}

export const SubjectSvgIcon: React.FC<SubjectSvgIconProps> = ({
  illustrationType,
  subjectTitle,
  courseOrder = 1,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const theme = resolveSubjectThemeKey(subjectTitle, illustrationType);
  const pal = getPaletteForTheme(theme, courseOrder, subjectTitle);

  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 rounded-md'
      : size === 'sm'
        ? 'w-7 h-7 rounded-lg'
        : size === 'lg'
          ? 'w-11 h-11 rounded-xl'
          : 'w-9 h-9 rounded-lg';

  const gradId = `sub-icon-${uid}`;

  const renderGlyph = () => {
    switch (theme) {
      case 'computacion':
        return (
          <g fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <rect x="6" y="7" width="20" height="13" rx="2.5" fill="#0f172a" fillOpacity="0.35" stroke={pal.accent} />
            <path d="M12 13l-2.5 2L12 17M16.5 17l2.5-2-2.5-2" stroke="#ffffff" />
            <path d="M11 24h10M16 20v4" stroke={pal.accent} />
          </g>
        );
      case 'robotica':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <line x1="16" y1="4.5" x2="16" y2="8.5" stroke={pal.soft} strokeWidth="2.2" />
            <circle cx="16" cy="4.2" r="1.8" fill={pal.soft} />
            <rect x="7.5" y="8.5" width="17" height="13.5" rx="3.5" fill="#0f172a" fillOpacity="0.45" stroke={pal.accent} strokeWidth="2" />
            <circle cx="12.5" cy="14.5" r="2" fill="#ffffff" />
            <circle cx="19.5" cy="14.5" r="2" fill="#ffffff" />
            <line x1="12" y1="18.8" x2="20" y2="18.8" stroke={pal.soft} strokeWidth="2" />
            <path d="M11.5 24.5h9" stroke={pal.accent} strokeWidth="2" />
          </g>
        );
      case 'matematica':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 24L25 24L25 9Z" fill="#ffffff" fillOpacity="0.18" stroke="#ffffff" strokeWidth="2" />
            <path d="M9.5 11.5h10M12 11.5v7M16.8 11.5v5.8c0 .8.6 1.2 1.3 1.2" stroke={pal.accent} strokeWidth="2.2" />
          </g>
        );
      case 'fisica':
        return (
          <g fill="none" strokeLinecap="round">
            <ellipse cx="16" cy="16" rx="10.5" ry="4.2" transform="rotate(35 16 16)" stroke={pal.accent} strokeWidth="1.9" />
            <ellipse cx="16" cy="16" rx="10.5" ry="4.2" transform="rotate(-35 16 16)" stroke="#ffffff" strokeWidth="1.9" />
            <circle cx="16" cy="16" r="2.6" fill={pal.soft} />
          </g>
        );
      case 'quimica':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 6.5h6M14 6.5v5l-5.5 9.8A2 2 0 0 0 10.2 24h11.6a2 2 0 0 0 1.7-2.7L18 11.5v-5" stroke="#ffffff" strokeWidth="2" />
            <path d="M10.4 18.5h11.2l1.2 2.2a1.2 1.2 0 0 1-1 1.8H10.2a1.2 1.2 0 0 1-1-1.8l1.2-2.2z" fill={pal.soft} fillOpacity="0.75" />
            <circle cx="15" cy="15.2" r="1.3" fill={pal.accent} />
            <circle cx="17.8" cy="13.5" r="1" fill="#ffffff" />
          </g>
        );
      case 'biologia':
        return (
          <g fill="none" strokeLinecap="round">
            <path d="M10 6.5c6 3.5 6 6.5 0 9.5s-6 6 0 9.5" stroke="#ffffff" strokeWidth="2.1" />
            <path d="M22 6.5c-6 3.5-6 6.5 0 9.5s6 6 0 9.5" stroke={pal.soft} strokeWidth="2.1" />
            <line x1="11.5" y1="9" x2="20.5" y2="9" stroke={pal.accent} strokeWidth="1.7" />
            <line x1="11.5" y1="16" x2="20.5" y2="16" stroke={pal.accent} strokeWidth="1.7" />
            <line x1="11.5" y1="23" x2="20.5" y2="23" stroke={pal.accent} strokeWidth="1.7" />
          </g>
        );
      case 'ciencias':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8.5 22.5C8.5 13 14 8 23.5 8c0 9.5-5 14.5-15 14.5z" fill={pal.soft} fillOpacity="0.32" stroke="#ffffff" strokeWidth="2" />
            <path d="M8.5 23.5c3.5-3.5 7-7 11-11" stroke={pal.accent} strokeWidth="1.9" />
            <circle cx="22.5" cy="21" r="3" fill={pal.accent} fillOpacity="0.85" />
          </g>
        );
      case 'lengua':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 9.5c3.5 0 7 1 9.5 3 2.5-2 6-3 9.5-3v13.5c-3.5 0-7 1-9.5 2.5-2.5-1.5-6-2.5-9.5-2.5V9.5z" fill="#ffffff" fillOpacity="0.16" stroke="#ffffff" strokeWidth="2" />
            <line x1="16" y1="12.5" x2="16" y2="25" stroke={pal.soft} strokeWidth="2" />
            <line x1="9.5" y1="14" x2="13.2" y2="14.6" stroke={pal.accent} strokeWidth="1.6" />
            <line x1="18.8" y1="14.6" x2="22.5" y2="14" stroke={pal.accent} strokeWidth="1.6" />
          </g>
        );
      case 'lectura':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 10.5c3.2 0 6.2.8 9 2.5 2.8-1.7 5.8-2.5 9-2.5v13c-3.2 0-6.2.8-9 2.2-2.8-1.4-5.8-2.2-9-2.2v-13z" fill="#ffffff" fillOpacity="0.18" stroke="#ffffff" strokeWidth="2" />
            <path d="M19.5 7.5v8.5l2-1.5 2 1.5V7.5z" fill={pal.soft} stroke={pal.soft} strokeWidth="1.2" />
            <circle cx="11.5" cy="7.5" r="1.4" fill={pal.accent} />
          </g>
        );
      case 'ingles':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 9.5a2.5 2.5 0 0 1 2.5-2.5h11a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-6.5l-4 3v-3H9a2.5 2.5 0 0 1-2.5-2.5v-7z" fill="#ffffff" fillOpacity="0.2" stroke="#ffffff" strokeWidth="1.9" />
            <path d="M11.5 15.5l2.2-5.5 2.2 5.5M12.2 13.8h3" stroke={pal.accent} strokeWidth="1.8" />
            <path d="M17.5 21h5a2 2 0 0 0 2-2v-4.5" stroke={pal.soft} strokeWidth="2" />
          </g>
        );
      case 'historia':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 11.5L16 6.5l9.5 5H6.5z" fill={pal.soft} fillOpacity="0.45" stroke="#ffffff" strokeWidth="1.9" />
            <line x1="9.5" y1="12" x2="9.5" y2="22" stroke="#ffffff" strokeWidth="2.1" />
            <line x1="16" y1="12" x2="16" y2="22" stroke={pal.accent} strokeWidth="2.1" />
            <line x1="22.5" y1="12" x2="22.5" y2="22" stroke="#ffffff" strokeWidth="2.1" />
            <line x1="6.5" y1="24" x2="25.5" y2="24" stroke="#ffffff" strokeWidth="2.2" />
          </g>
        );
      case 'sociales':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="16" cy="16" r="9.5" fill="#ffffff" fillOpacity="0.14" stroke="#ffffff" strokeWidth="2" />
            <ellipse cx="16" cy="16" rx="4.5" ry="9.5" stroke={pal.accent} strokeWidth="1.7" />
            <line x1="7" y1="16" x2="25" y2="16" stroke={pal.accent} strokeWidth="1.7" />
            <circle cx="21" cy="11" r="2.2" fill={pal.soft} />
          </g>
        );
      case 'filosofia':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="16" cy="15.5" r="8.5" fill="#ffffff" fillOpacity="0.14" stroke="#ffffff" strokeWidth="1.9" />
            <circle cx="13" cy="14" r="2.2" stroke={pal.accent} strokeWidth="1.8" />
            <circle cx="19" cy="14" r="2.2" stroke={pal.accent} strokeWidth="1.8" />
            <path d="M14.8 17.2l1.2 1.8 1.2-1.8" stroke={pal.soft} strokeWidth="1.9" />
            <path d="M10.5 8.5l2.5 1.8M21.5 8.5L19 10.3" stroke={pal.soft} strokeWidth="1.9" />
          </g>
        );
      case 'ciudadania':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <line x1="16" y1="7" x2="16" y2="24" stroke="#ffffff" strokeWidth="2" />
            <line x1="9" y1="10.5" x2="23" y2="10.5" stroke={pal.accent} strokeWidth="2" />
            <path d="M9 10.5L6.5 16.5h5L9 10.5zM23 10.5l-2.5 6h5L23 10.5z" fill={pal.soft} fillOpacity="0.4" stroke="#ffffff" strokeWidth="1.6" />
            <line x1="11.5" y1="24" x2="20.5" y2="24" stroke="#ffffff" strokeWidth="2.2" />
          </g>
        );
      case 'educacion_fisica':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="16" cy="17.5" r="8.2" fill="#ffffff" fillOpacity="0.16" stroke="#ffffff" strokeWidth="2" />
            <line x1="13.5" y1="6.5" x2="18.5" y2="6.5" stroke={pal.accent} strokeWidth="2.2" />
            <line x1="16" y1="6.5" x2="16" y2="9.3" stroke={pal.accent} strokeWidth="2" />
            <path d="M16 17.5l3.8-3.8" stroke={pal.soft} strokeWidth="2.3" />
            <circle cx="16" cy="17.5" r="1.5" fill="#ffffff" />
          </g>
        );
      case 'eca':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M16 6.5c-5.5 0-9.5 4-9.5 9.2 0 4.6 3.2 8.8 7.8 8.8 1.4 0 2.4-.9 2.4-2.1 0-.9-.5-1.6-.5-2.3 0-1.1.9-1.9 2.1-1.9h2.2c2.9 0 5-2 5-4.7 0-4.1-4.1-7-9.5-7z"
              fill="#ffffff"
              fillOpacity="0.18"
              stroke="#ffffff"
              strokeWidth="1.9"
            />
            <circle cx="11.5" cy="13.5" r="1.5" fill={pal.soft} />
            <circle cx="15" cy="10.5" r="1.5" fill={pal.accent} />
            <circle cx="19.5" cy="12" r="1.5" fill="#ffffff" />
          </g>
        );
      case 'emprendimiento':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <rect x="7.5" y="18.5" width="3.5" height="6" rx="1" fill={pal.accent} />
            <rect x="14" y="14.5" width="3.5" height="10" rx="1" fill="#ffffff" />
            <rect x="20.5" y="10" width="3.5" height="14.5" rx="1" fill={pal.soft} />
            <path d="M8 14.5l6.5-5 4 2.5 5.5-5" stroke="#ffffff" strokeWidth="2" />
            <path d="M21 7h3v3" stroke="#ffffff" strokeWidth="2" />
          </g>
        );
      case 'orientacion':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="16" cy="16" r="9.5" fill="#ffffff" fillOpacity="0.14" stroke="#ffffff" strokeWidth="2" />
            <polygon points="19.5,12.5 17,17 12.5,19.5 15,15" fill={pal.soft} stroke="#ffffff" strokeWidth="1.3" />
            <circle cx="16" cy="16" r="1.3" fill="#ffffff" />
          </g>
        );
      case 'acompanamiento':
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M16 24.5s-8-4.8-8-10.8a4.6 4.6 0 0 1 8-3.1 4.6 4.6 0 0 1 8 3.1c0 6-8 10.8-8 10.8z"
              fill={pal.soft}
              fillOpacity="0.45"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <circle cx="16" cy="14" r="2.2" fill="#ffffff" />
          </g>
        );
      default:
        return (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="16,7.5 26,12.5 16,17.5 6,12.5" fill="#ffffff" fillOpacity="0.22" stroke="#ffffff" strokeWidth="1.9" />
            <path d="M10 14.8v5.2c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5.2" stroke={pal.accent} strokeWidth="1.9" />
            <line x1="25" y1="13" x2="25" y2="20" stroke={pal.soft} strokeWidth="2" />
          </g>
        );
    }
  };

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden shadow-xs ${sizeClass} ${className}`}
      title={subjectTitle}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="w-full h-full">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={pal.bg1} />
            <stop offset="100%" stopColor={pal.bg2} />
          </linearGradient>
        </defs>
        <rect width="32" height="32" fill={`url(#${gradId})`} />
        <polygon points="0,0 20,0 11,32 0,32" fill="#ffffff" fillOpacity="0.07" />
        {renderGlyph()}
      </svg>
    </span>
  );
};

export const CourseSvgCover: React.FC<CourseSvgCoverProps> = ({
  illustrationType,
  courseOrder,
  subjectTitle,
  courseLabel,
}) => {
  const uid = useId().replace(/:/g, '');
  const theme = resolveSubjectThemeKey(subjectTitle, illustrationType);

  const renderArtwork = () => {
    if (theme === 'computacion') {
      const pal = getPaletteForTheme('computacion', courseOrder, subjectTitle);
      const variant = Math.max(0, courseOrder - 1) % 4;
      const gradId = `comp-grad-${uid}`;
      return (
        <svg viewBox="0 0 320 180" className="w-full h-full object-cover" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={pal.bg1} />
              <stop offset="100%" stopColor={pal.bg2} />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill={`url(#${gradId})`} />
          <polygon points="0,0 190,0 120,180 0,180" fill="#ffffff" fillOpacity="0.06" />
          <polygon points="180,0 320,0 320,115 235,180" fill="#000000" fillOpacity="0.08" />

          {variant === 0 && (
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

    if (theme === 'robotica') {
      const pal = getPaletteForTheme('robotica', courseOrder, subjectTitle);
      const variant = Math.max(0, courseOrder - 8) % 3;
      const gradId = `rob-grad-${uid}`;
      return (
        <svg viewBox="0 0 320 180" className="w-full h-full object-cover" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={pal.bg1} />
              <stop offset="100%" stopColor={pal.bg2} />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill={`url(#${gradId})`} />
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
            <g transform="translate(78, 16)">
              <rect x="26" y="92" width="60" height="14" rx="4" fill={pal.accent} fillOpacity="0.85" />
              <line x1="56" y1="92" x2="88" y2="44" stroke={pal.accent} strokeWidth="10" strokeLinecap="round" />
              <line x1="88" y1="44" x2="142" y2="54" stroke={pal.soft} strokeWidth="8" strokeLinecap="round" />
              <circle cx="56" cy="92" r="9" fill="#0f172a" stroke={pal.soft} strokeWidth="2.5" />
              <circle cx="88" cy="44" r="10" fill="#0f172a" stroke={pal.accent} strokeWidth="2.5" />
              <path d="M142,46 L158,38 M142,62 L158,70" stroke={pal.accent} strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="144" cy="24" r="14" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="4" strokeDasharray="5 4" />
            </g>
          )}
        </svg>
      );
    }

    const pal = getPaletteForTheme(theme, courseOrder, subjectTitle);
    const gradId = `subj-grad-${uid}`;

    return (
      <svg viewBox="0 0 320 180" className="w-full h-full object-cover" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={pal.bg1} />
            <stop offset="100%" stopColor={pal.bg2} />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill={`url(#${gradId})`} />
        <polygon points="0,0 190,0 120,180 0,180" fill="#ffffff" fillOpacity="0.06" />
        <polygon points="210,0 320,0 320,130 245,180" fill="#000000" fillOpacity="0.09" />

        {theme === 'matematica' && (
          <g>
            {/* Subtle coordinate plane grid */}
            <g stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1">
              <line x1="40" y1="30" x2="280" y2="30" />
              <line x1="40" y1="60" x2="280" y2="60" />
              <line x1="40" y1="90" x2="280" y2="90" />
              <line x1="40" y1="120" x2="280" y2="120" />
              <line x1="100" y1="14" x2="100" y2="136" />
              <line x1="160" y1="14" x2="160" y2="136" />
              <line x1="220" y1="14" x2="220" y2="136" />
            </g>
            <path d="M55,118 Q160,12 265,118" fill="none" stroke={pal.soft} strokeWidth="2.5" strokeDasharray="5 4" />
            <polygon points="95,108 195,108 195,38" fill="#0f172a" fillOpacity="0.55" stroke={pal.accent} strokeWidth="2.2" />
            <rect x="181" y="94" width="14" height="14" fill="none" stroke={pal.soft} strokeWidth="1.8" />
            <circle cx="235" cy="54" r="24" fill="#0f172a" fillOpacity="0.65" stroke={pal.accent} strokeWidth="2" />
            <text x="223" y="63" fill="#ffffff" fontSize="26" fontFamily="serif" fontWeight="bold">π</text>
          </g>
        )}

        {theme === 'fisica' && (
          <g transform="translate(80, 16)">
            <ellipse cx="80" cy="54" rx="64" ry="22" transform="rotate(28 80 54)" fill="none" stroke={pal.accent} strokeWidth="2.2" />
            <ellipse cx="80" cy="54" rx="64" ry="22" transform="rotate(-28 80 54)" fill="none" stroke={pal.soft} strokeWidth="2.2" />
            <ellipse cx="80" cy="54" rx="64" ry="22" transform="rotate(90 80 54)" fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.8" />
            <circle cx="80" cy="54" r="11" fill={pal.soft} stroke="#ffffff" strokeWidth="2" />
            <circle cx="26" cy="40" r="4" fill="#ffffff" />
            <circle cx="134" cy="68" r="4" fill={pal.accent} />
            <path d="M-20,94 Q20,76 60,94 T140,94 T190,94" fill="none" stroke={pal.accent} strokeOpacity="0.45" strokeWidth="2" />
          </g>
        )}

        {theme === 'quimica' && (
          <g transform="translate(76, 16)">
            {/* Hexagonal benzene bond */}
            <polygon points="134,26 156,39 156,65 134,78 112,65 112,39" fill="#0f172a" fillOpacity="0.45" stroke={pal.accent} strokeWidth="2" />
            <circle cx="134" cy="52" r="11" fill="none" stroke={pal.soft} strokeWidth="1.8" strokeDasharray="4 3" />
            {/* Erlenmeyer flask */}
            <path d="M44,18 L66,18 M49,18 L49,44 L24,94 A6,6 0 0 0 29,102 L81,102 A6,6 0 0 0 86,94 L61,44 L61,18" fill="#0f172a" fillOpacity="0.7" stroke="#ffffff" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M32,78 L78,78 L84,92 A4,4 0 0 1 80,98 L30,98 A4,4 0 0 1 26,92 Z" fill={pal.soft} fillOpacity="0.82" />
            <circle cx="48" cy="66" r="4" fill={pal.accent} />
            <circle cx="58" cy="54" r="3" fill="#ffffff" />
            <circle cx="52" cy="86" r="3.5" fill="#ffffff" fillOpacity="0.85" />
          </g>
        )}

        {theme === 'biologia' && (
          <g transform="translate(68, 16)">
            {/* DNA Double Helix */}
            <g fill="none" strokeLinecap="round">
              <path d="M22,22 C54,22 54,88 86,88 C118,88 118,22 150,22" stroke="#ffffff" strokeWidth="3.5" />
              <path d="M22,88 C54,88 54,22 86,22 C118,22 118,88 150,88" stroke={pal.soft} strokeWidth="3.5" />
              <line x1="34" y1="30" x2="34" y2="80" stroke={pal.accent} strokeWidth="2" />
              <line x1="54" y1="55" x2="54" y2="55" stroke={pal.accent} strokeWidth="2" />
              <line x1="70" y1="30" x2="70" y2="80" stroke={pal.accent} strokeWidth="2" />
              <line x1="102" y1="30" x2="102" y2="80" stroke={pal.accent} strokeWidth="2" />
              <line x1="138" y1="30" x2="138" y2="80" stroke={pal.accent} strokeWidth="2" />
            </g>
            {/* Cellular circle */}
            <circle cx="164" cy="78" r="22" fill="#0f172a" fillOpacity="0.55" stroke={pal.accent} strokeWidth="2" />
            <circle cx="164" cy="78" r="7" fill={pal.soft} />
          </g>
        )}

        {theme === 'ciencias' && (
          <g transform="translate(76, 18)">
            <circle cx="84" cy="54" r="40" fill="#0f172a" fillOpacity="0.55" stroke={pal.accent} strokeWidth="2.2" />
            <path d="M58,82 C58,48 80,28 114,28 C114,62 94,82 58,82 Z" fill={pal.soft} fillOpacity="0.82" stroke="#ffffff" strokeWidth="2" />
            <path d="M58,82 C72,68 88,52 106,36" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="144" cy="34" r="14" fill="#0f172a" fillOpacity="0.65" stroke={pal.soft} strokeWidth="2" />
            <ellipse cx="144" cy="34" rx="22" ry="7" transform="rotate(-20 144 34)" fill="none" stroke={pal.accent} strokeWidth="1.8" />
          </g>
        )}

        {theme === 'lengua' && (
          <g transform="translate(72, 20)">
            {/* Open Book */}
            <path d="M18,22 C44,22 68,28 88,40 C108,28 132,22 158,22 L158,92 C132,92 108,98 88,108 C68,98 44,92 18,92 Z" fill="#0f172a" fillOpacity="0.72" stroke={pal.accent} strokeWidth="2.2" strokeLinejoin="round" />
            <line x1="88" y1="40" x2="88" y2="108" stroke={pal.soft} strokeWidth="2.5" />
            <g stroke={pal.accent} strokeOpacity="0.75" strokeWidth="2.4" strokeLinecap="round">
              <line x1="34" y1="42" x2="72" y2="48" />
              <line x1="34" y1="56" x2="72" y2="62" />
              <line x1="34" y1="70" x2="64" y2="75" />
              <line x1="104" y1="48" x2="142" y2="42" />
              <line x1="104" y1="62" x2="142" y2="56" />
              <line x1="104" y1="75" x2="132" y2="70" />
            </g>
            {/* Fountain pen nib */}
            <polygon points="154,12 168,26 144,44 136,36" fill={pal.soft} stroke="#ffffff" strokeWidth="1.5" />
          </g>
        )}

        {theme === 'lectura' && (
          <g transform="translate(74, 18)">
            <circle cx="86" cy="54" r="46" fill={pal.soft} fillOpacity="0.16" />
            <path d="M22,30 C48,30 68,36 86,46 C104,36 124,30 150,30 L150,94 C124,94 104,100 86,108 C68,100 48,94 22,94 Z" fill="#0f172a" fillOpacity="0.75" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
            <path d="M116,18 L134,18 L134,54 L125,46 L116,54 Z" fill={pal.soft} stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="48" cy="22" r="5" fill={pal.accent} />
            <circle cx="62" cy="14" r="3" fill={pal.soft} />
          </g>
        )}

        {theme === 'ingles' && (
          <g transform="translate(72, 18)">
            {/* Overlapping conversation bubbles & globe arc */}
            <rect x="14" y="16" width="102" height="62" rx="14" fill="#0f172a" fillOpacity="0.78" stroke={pal.accent} strokeWidth="2.2" />
            <polygon points="32,78 48,78 30,94" fill="#0f172a" stroke={pal.accent} strokeWidth="2" />
            <text x="34" y="54" fill="#ffffff" fontSize="22" fontFamily="sans-serif" fontWeight="bold">Aa</text>
            <rect x="74" y="42" width="28" height="6" rx="3" fill={pal.soft} />
            <rect x="74" y="54" width="20" height="6" rx="3" fill={pal.accent} />
            <circle cx="138" cy="70" r="28" fill="#0f172a" fillOpacity="0.7" stroke={pal.soft} strokeWidth="2" />
            <ellipse cx="138" cy="70" rx="12" ry="28" fill="none" stroke={pal.accent} strokeWidth="1.6" />
            <line x1="110" y1="70" x2="166" y2="70" stroke={pal.accent} strokeWidth="1.6" />
          </g>
        )}

        {theme === 'historia' && (
          <g transform="translate(76, 18)">
            {/* Classical columns & pediment */}
            <polygon points="18,36 84,8 150,36" fill="#0f172a" fillOpacity="0.75" stroke={pal.soft} strokeWidth="2.2" strokeLinejoin="round" />
            <rect x="26" y="40" width="16" height="54" rx="2" fill="#0f172a" fillOpacity="0.7" stroke={pal.accent} strokeWidth="2" />
            <rect x="60" y="40" width="16" height="54" rx="2" fill="#0f172a" fillOpacity="0.7" stroke={pal.accent} strokeWidth="2" />
            <rect x="94" y="40" width="16" height="54" rx="2" fill="#0f172a" fillOpacity="0.7" stroke={pal.accent} strokeWidth="2" />
            <rect x="128" y="40" width="16" height="54" rx="2" fill="#0f172a" fillOpacity="0.7" stroke={pal.accent} strokeWidth="2" />
            <rect x="14" y="96" width="140" height="10" rx="3" fill={pal.accent} fillOpacity="0.88" />
          </g>
        )}

        {theme === 'sociales' && (
          <g transform="translate(82, 16)">
            <circle cx="78" cy="56" r="42" fill="#0f172a" fillOpacity="0.65" stroke="#ffffff" strokeWidth="2.2" />
            <ellipse cx="78" cy="56" rx="20" ry="42" fill="none" stroke={pal.accent} strokeWidth="1.8" />
            <line x1="36" y1="56" x2="120" y2="56" stroke={pal.accent} strokeWidth="1.8" />
            <path d="M44,36 Q78,44 112,36" fill="none" stroke={pal.accent} strokeOpacity="0.75" strokeWidth="1.6" />
            <path d="M44,76 Q78,68 112,76" fill="none" stroke={pal.accent} strokeOpacity="0.75" strokeWidth="1.6" />
            <circle cx="112" cy="34" r="10" fill={pal.soft} stroke="#ffffff" strokeWidth="2" />
            <circle cx="112" cy="34" r="3.5" fill="#0f172a" />
          </g>
        )}

        {theme === 'filosofia' && (
          <g transform="translate(82, 16)">
            <circle cx="78" cy="54" r="42" fill="#0f172a" fillOpacity="0.65" stroke={pal.accent} strokeWidth="2.2" />
            {/* Stylized Owl / Wisdom Emblem */}
            <circle cx="62" cy="48" r="12" fill="#1e293b" stroke="#ffffff" strokeWidth="2" />
            <circle cx="94" cy="48" r="12" fill="#1e293b" stroke="#ffffff" strokeWidth="2" />
            <circle cx="62" cy="48" r="4.5" fill={pal.soft} />
            <circle cx="94" cy="48" r="4.5" fill={pal.soft} />
            <polygon points="78,56 71,68 85,68" fill={pal.soft} />
            <path d="M48,26 L62,36 M108,26 L94,36" stroke={pal.accent} strokeWidth="3" strokeLinecap="round" />
          </g>
        )}

        {theme === 'ciudadania' && (
          <g transform="translate(78, 16)">
            <line x1="82" y1="16" x2="82" y2="96" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
            <line x1="36" y1="32" x2="128" y2="32" stroke={pal.accent} strokeWidth="3" strokeLinecap="round" />
            <path d="M36,32 L20,66 L52,66 Z" fill={pal.soft} fillOpacity="0.45" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
            <path d="M128,32 L112,66 L144,66 Z" fill={pal.soft} fillOpacity="0.45" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
            <rect x="52" y="96" width="60" height="8" rx="4" fill={pal.accent} />
          </g>
        )}

        {theme === 'educacion_fisica' && (
          <g transform="translate(74, 16)">
            {/* Track curves & stopwatch */}
            <path d="M-40,94 Q86,28 212,94" fill="none" stroke={pal.accent} strokeOpacity="0.4" strokeWidth="6" />
            <path d="M-40,108 Q86,42 212,108" fill="none" stroke={pal.soft} strokeOpacity="0.35" strokeWidth="6" />
            <rect x="74" y="10" width="24" height="8" rx="3" fill={pal.accent} />
            <circle cx="86" cy="60" r="38" fill="#0f172a" fillOpacity="0.78" stroke="#ffffff" strokeWidth="2.5" />
            <circle cx="86" cy="60" r="30" fill="none" stroke={pal.accent} strokeWidth="1.5" strokeDasharray="4 4" />
            <line x1="86" y1="60" x2="105" y2="41" stroke={pal.soft} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="86" cy="60" r="4.5" fill="#ffffff" />
          </g>
        )}

        {theme === 'eca' && (
          <g transform="translate(74, 16)">
            {/* Painter's palette & music note */}
            <path
              d="M84,18 C48,18 22,42 22,68 C22,94 44,106 66,106 C76,106 82,99 82,91 C82,84 76,80 76,74 C76,66 84,61 94,61 L110,61 C128,61 142,48 142,34 C142,24 116,18 84,18 Z"
              fill="#0f172a"
              fillOpacity="0.72"
              stroke={pal.accent}
              strokeWidth="2.2"
            />
            <circle cx="52" cy="50" r="7" fill={pal.soft} />
            <circle cx="76" cy="36" r="7" fill={pal.accent} />
            <circle cx="104" cy="38" r="6" fill="#34d399" />
            <circle cx="54" cy="76" r="7" fill="#fb7185" />
            {/* Musical eighth note */}
            <path d="M150,24 L150,72 M150,24 L170,18 L170,30 L150,36" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <ellipse cx="142" cy="74" rx="10" ry="7" fill={pal.soft} />
          </g>
        )}

        {theme === 'emprendimiento' && (
          <g transform="translate(74, 16)">
            <rect x="26" y="72" width="22" height="32" rx="4" fill={pal.accent} fillOpacity="0.85" />
            <rect x="58" y="54" width="22" height="50" rx="4" fill="#ffffff" fillOpacity="0.9" />
            <rect x="90" y="34" width="22" height="70" rx="4" fill={pal.soft} />
            <path d="M22,52 L66,28 L96,38 L140,14" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <polygon points="144,12 128,12 140,26" fill={pal.soft} />
            <circle cx="144" cy="64" r="18" fill="#0f172a" fillOpacity="0.65" stroke={pal.accent} strokeWidth="2" />
            <circle cx="144" cy="64" r="6" fill={pal.soft} />
          </g>
        )}

        {theme === 'orientacion' && (
          <g transform="translate(80, 16)">
            <circle cx="80" cy="56" r="42" fill="#0f172a" fillOpacity="0.7" stroke={pal.accent} strokeWidth="2.2" />
            <circle cx="80" cy="56" r="32" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 4" />
            <polygon points="104,32 88,64 56,80 72,48" fill={pal.soft} stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="80" cy="56" r="5" fill="#ffffff" />
          </g>
        )}

        {theme === 'acompanamiento' && (
          <g transform="translate(76, 16)">
            <circle cx="84" cy="54" r="44" fill={pal.accent} fillOpacity="0.16" />
            <path
              d="M84,96 C84,96 36,68 36,38 C36,23 48,14 62,14 C72,14 80,20 84,27 C88,20 96,14 106,14 C120,14 132,23 132,38 C132,68 84,96 84,96 Z"
              fill="#0f172a"
              fillOpacity="0.65"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="84" cy="48" r="12" fill={pal.soft} />
          </g>
        )}

        {theme === 'general' && (
          <g transform="translate(76, 18)">
            <circle cx="84" cy="54" r="42" fill="#0f172a" fillOpacity="0.45" stroke={pal.accent} strokeWidth="2" />
            <polygon points="84,24 130,46 84,68 38,46" fill={pal.accent} fillOpacity="0.9" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M56,56 L56,78 C56,86 68,92 84,92 C100,92 112,86 112,78 L112,56" fill="#0f172a" fillOpacity="0.7" stroke={pal.soft} strokeWidth="2.2" />
            <line x1="126" y1="48" x2="126" y2="78" stroke={pal.soft} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}
      </svg>
    );
  };

  return (
    <div className="relative h-36 sm:h-40 w-full overflow-hidden bg-slate-900 select-none">
      {renderArtwork()}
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
