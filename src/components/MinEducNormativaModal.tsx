import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  HelpCircle,
  Scale,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';

interface MinEducNormativaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MinEducNormativaModal: React.FC<MinEducNormativaModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'normativa' | 'estudio_caso' | 'tecnico'>(
    'normativa'
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-display font-semibold">
                Normativa MINEDEC 2026 y Guías de Bachillerato
              </h2>
              <p className="text-xs text-slate-400">
                Acuerdo Nro. MINEDEC-2026-00082-A · Lineamientos oficiales Ecuador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex items-center gap-6 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('normativa')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'normativa'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Evaluación y Alerta Temprana (Art. 10–13)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('estudio_caso')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'estudio_caso'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Estudio de Caso (Bachillerato en Ciencias)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tecnico')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'tecnico'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Trabajo Técnico-Tecnológico Interdisciplinario
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm text-slate-700">
          {activeTab === 'normativa' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                <h3 className="text-sm font-semibold text-blue-950 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-700" />
                  <span>Acuerdo Ministerial MINEDEC-MINEDEC-2026-00082-A</span>
                </h3>
                <p className="text-xs text-blue-900 leading-relaxed">
                  Rige la evaluación de los aprendizajes, descripción cualitativa del comportamiento y
                  procesos organizacionales en el Sistema Nacional de Educación para el año lectivo
                  2026–2027. Establece ponderaciones 70% formativo / 30% sumativo y protocolos de
                  mejora de calificaciones.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span>Alerta Temprana (Art. 10)</span>
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
                    <li>Se activa cuando el estudiante obtiene entre <strong>0,01 y 6,99 puntos</strong> (o E- a C+ en cualitativo).</li>
                    <li>Notificación obligatoria a padres/representantes y activación de refuerzo pedagógico.</li>
                    <li>Evaluación psicopedagógica opcional/derivación UDAI si no hay avances.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <BookOpen className="w-4 h-4 text-emerald-600" />
                    <span>Mejora de Calificaciones (Art. 11–13)</span>
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
                    <li><strong>Mejora Directa (notas 7,01 a 8,99):</strong> Hasta 9,00 puntos tras evaluación adicional (máx. 1 por asignatura / 3 en el año).</li>
                    <li><strong>Refuerzo Pedagógico (notas 0,01 a 6,99):</strong> Hasta 7,00 puntos tras refuerzo (máx. 2 por asignatura / 6 en el año).</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'estudio_caso' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 space-y-2">
                <h3 className="text-sm font-semibold text-purple-950 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-700" />
                  <span>Esquema General del Estudio de Caso (Bachillerato en Ciencias)</span>
                </h3>
                <p className="text-xs text-purple-950 leading-relaxed">
                  Investigación en la que los estudiantes analizan un problema o situación real de su
                  comunidad relacionando conocimientos de dos o más asignaturas. Calificación total:
                  <strong> 10 puntos</strong> (8 pts desarrollo y producto final + 2 pts sustentación oral).
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Fases del Proceso
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {[
                    { f: 'Fase 1', t: 'Elección y Planificación', d: 'Identificar problema, justificación, pregunta de investigación y objetivo.' },
                    { f: 'Fase 2', t: 'Búsqueda de Información', d: 'Consulta bibliográfica, artículos y selección de fuentes confiables.' },
                    { f: 'Fase 3', t: 'Investigación y Análisis', d: 'Recopilación de datos (encuestas/entrevistas) y sistematización.' },
                    { f: 'Fase 4', t: 'Presentación de Resultados', d: 'Redacción de conclusiones, recomendaciones y ajuste con docente tutor.' },
                    { f: 'Fase 5', t: 'Sustentación Oral', d: 'Exposición ante tribunal docente y respuestas a inquietudes.' },
                  ].map((item) => (
                    <div key={item.f} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                      <span className="font-semibold text-purple-700">{item.f}: {item.t}</span>
                      <p className="text-slate-600">{item.d}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Estructura Sugerida del Informe Escrito (9 Apartados)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  {[
                    '1. Portada e Institución',
                    '2. Introducción',
                    '3. Objetivos',
                    '4. Marco Teórico',
                    '5. Metodología',
                    '6. Resultados y Análisis',
                    '7. Conclusiones y Recomendaciones',
                    '8. Referencias Bibliográficas',
                    '9. Anexos y Evidencias',
                  ].map((ap) => (
                    <div key={ap} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800 flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                      <span>{ap}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tecnico' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                <h3 className="text-sm font-semibold text-emerald-950 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-700" />
                  <span>Trabajo Académico Técnico-Tecnológico Interdisciplinario</span>
                </h3>
                <p className="text-xs text-emerald-950 leading-relaxed">
                  Proyecto mediante el cual aplicas conocimientos y competencias de tu figura
                  profesional para atender una necesidad o resolver un problema real del entorno
                  productivo. Calificación: <strong>8 puntos</strong> producto y prototipo + <strong>2 puntos</strong> sustentación oral.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  6 Fases para Desarrollar tu Proyecto
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {[
                    { f: '1.ª Fase', t: 'Identifica y Planifica', d: 'Problema del entorno productivo, objetivos y cronograma.' },
                    { f: '2.ª Fase', t: 'Investiga Alternativas', d: 'Causas, fuentes confiables y módulos formativos a utilizar.' },
                    { f: '3.ª Fase', t: 'Diseña Solución Técnica', d: 'Planos, diagramas, presupuesto y medidas de seguridad.' },
                    { f: '4.ª Fase', t: 'Desarrolla e Implementa', d: 'Construcción del prototipo o prestación del servicio.' },
                    { f: '5.ª Fase', t: 'Comprueba y Evalúa', d: 'Pruebas de funcionamiento, costos y beneficios.' },
                    { f: '6.ª Fase', t: 'Presenta y Sustenta', d: 'Informe técnico final, demostración y sustentación oral.' },
                  ].map((item) => (
                    <div key={item.f} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                      <span className="font-semibold text-emerald-700">{item.f}: {item.t}</span>
                      <p className="text-slate-600">{item.d}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
