import React from 'react';

interface KhipuLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const KhipuLogo: React.FC<KhipuLogoProps> = ({ className = '', size = 'md' }) => {
  const dimension = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className={`${dimension} rounded-2xl bg-gradient-to-br from-blue-700 via-indigo-700 to-sky-600 shadow-md shadow-blue-700/20 flex items-center justify-center text-white shrink-0 relative overflow-hidden`}
      >
        {/* Khipu knot & circuit nodes geometric SVG motif */}
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5">
          {/* Main vertical khipu cord */}
          <line x1="18" y1="4" x2="18" y2="32" strokeLinecap="round" />
          {/* Hanging knots / circuit branches */}
          <path d="M10 10 L18 14 L26 10" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 20 L18 24 L26 20" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18" cy="14" r="2.5" fill="#ffffff" stroke="none" />
          <circle cx="18" cy="24" r="2.5" fill="#ffffff" stroke="none" />
          <circle cx="10" cy="10" r="1.5" fill="#ffffff" stroke="none" />
          <circle cx="26" cy="10" r="1.5" fill="#ffffff" stroke="none" />
          <circle cx="10" cy="20" r="1.5" fill="#ffffff" stroke="none" />
          <circle cx="26" cy="20" r="1.5" fill="#ffffff" stroke="none" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="font-display font-bold text-slate-900 tracking-tight text-lg leading-none">
          Khipu<span className="text-blue-700">Escolar</span>
        </span>
        <span className="text-[10px] font-medium tracking-wider uppercase text-slate-500 mt-0.5 whitespace-nowrap">
          Gestión Académica
        </span>
      </div>
    </div>
  );
};
