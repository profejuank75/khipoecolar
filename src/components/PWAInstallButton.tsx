import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-medium transition-colors whitespace-nowrap shrink-0 shadow-sm ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs sm:text-sm'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Instalar App</span>
      </button>
    );
  }

  // Fallback guide for iOS Safari or browsers where beforeinstallprompt hasn't fired yet
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-medium transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs sm:text-sm'
        }`}
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span>{isIOS ? 'Instalar en iPhone' : 'App Celular'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pwa-guide-title"
                  className="text-base font-display font-semibold text-slate-900"
                >
                  Instalar KhipuEscolar en tu Celular
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Úsala como aplicación nativa con acceso directo y soporte sin conexión.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-blue-700">1.</span>
                  <span>
                    Abre esta página en <strong>Safari</strong> y toca el botón{' '}
                    <strong className="inline-flex items-center gap-1">
                      Compartir <Share className="w-3.5 h-3.5 text-blue-700" />
                    </strong>{' '}
                    en la barra inferior.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-blue-700">2.</span>
                  <span>
                    Desliza hacia abajo y selecciona{' '}
                    <strong>&ldquo;Agregar a inicio&rdquo;</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-blue-700">3.</span>
                  <span>
                    Toca <strong>Agregar</strong> y abre el ícono de KhipuEscolar desde tu
                    pantalla principal.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-blue-700">1.</span>
                  <span>
                    En <strong>Chrome</strong> o <strong>Edge</strong> de Android, abre el menú
                    del navegador (<strong>⋮</strong> arriba a la derecha).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-blue-700">2.</span>
                  <span>
                    Selecciona <strong>&ldquo;Instalar aplicación&rdquo;</strong> o{' '}
                    <strong>&ldquo;Agregar a la pantalla principal&rdquo;</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-blue-700">3.</span>
                  <span>
                    Confirma para crear el acceso directo y usar la app a pantalla completa.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
