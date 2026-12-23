import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  History,
  Lock,
  Save,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  EvaluationWeights,
  LawPresetId,
  MieeConfig,
  MieeReinforcementMode,
  MieeSummativeReinfFormula,
  USER_ROLE_LABELS,
  UserRole,
  canApproveMieeConfig,
  canEditMieeDocument,
  canEditMieeRules,
} from '../types/education';
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_ORDER,
  DEFAULT_ANDES_MIEE_CONFIG,
  LAW_PRESETS,
  getMieeNormativeWarnings,
} from '../utils/evaluation';

interface MieeConfigPanelProps {
  activeRole: UserRole;
  actorName: string;
}

export const MieeConfigPanel: React.FC<MieeConfigPanelProps> = ({
  activeRole,
  actorName,
}) => {
  const { state, updateEvaluationModel, updateMieeConfig, applyLawPreset } = useSchool();

  const canEditDoc = canEditMieeDocument(activeRole);
  const canEditRules = canEditMieeRules(activeRole);
  const canApprove = canApproveMieeConfig(activeRole);

  const sourceConfig = state.mieeConfig ?? DEFAULT_ANDES_MIEE_CONFIG;
  const [draft, setDraft] = useState<MieeConfig>(sourceConfig);
  const [feedback, setFeedback] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(
    null
  );

  useEffect(() => {
    setDraft(state.mieeConfig ?? DEFAULT_ANDES_MIEE_CONFIG);
  }, [state.mieeConfig]);

  const weights = state.evaluationModel.weights;
  const formativeSum =
    (weights.tarea ?? 0) +
    (weights.leccion ?? 0) +
    (weights.taller ?? 0) +
    (weights.proyecto ?? 0);
  const summativeSum = (weights.interdisciplinar ?? 0) + (weights.examen ?? 0);
  const totalSum = formativeSum + summativeSum;

  const warnings = useMemo(
    () => getMieeNormativeWarnings(draft, weights),
    [draft, weights]
  );
  const hasBlockingErrors = warnings.some((w) => w.severity === 'error');

  const notify = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setFeedback({ msg, tone });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleWeightChange = (key: keyof EvaluationWeights, raw: number) => {
    if (!canEditRules) return;
    const clamped = Math.max(0, Math.min(100, Number.isNaN(raw) ? 0 : raw));
    updateEvaluationModel({
      ...state.evaluationModel,
      presetId: 'personalizado',
      lawReferenceName: 'Modelo Institucional Personalizado (MIEE)',
      weights: {
        ...weights,
        [key]: clamped,
      },
    });
  };

  const handleSaveDraft = () => {
    if (!canEditDoc && !canEditRules) return;
    const nowDate = new Date().toISOString().slice(0, 10);
    const nextLog = [
      {
        at: nowDate,
        actor: actorName,
        role: activeRole,
        action: canEditRules ? 'Actualización de parámetros MIEE' : 'Registro documental MIEE',
        summary: canEditRules
          ? `Versión ${draft.version} guardada en ${draft.status}. Acta: ${draft.actaNumber || 'pendiente'}. Fórmula refuerzo sumativo: ${draft.summativeReinfFormula === 'promedio_2' ? 'Promedio 2 (AM 082-A)' : 'Promedio 3 (§6.4.4)'}.`
          : `Respaldo documental actualizado. Acta: ${draft.actaNumber || 'pendiente'}.`,
      },
      ...(draft.changeLog ?? []),
    ].slice(0, 15);

    updateMieeConfig({
      ...draft,
      updatedBy: actorName,
      updatedAt: nowDate,
      changeLog: nextLog,
    });
    notify('Configuración del modelo de evaluación institucional guardada correctamente.');
  };

  const handleApproveAndActivate = () => {
    if (!canApprove) return;
    if (hasBlockingErrors) {
      notify(
        'No se puede aprobar mientras existan incompatibilidades normativas. Corrige los errores marcados primero.',
        'err'
      );
      return;
    }
    if (!draft.actaNumber.trim()) {
      notify(
        'Registra el número de acta de aprobación antes de activar oficialmente el MIEE.',
        'err'
      );
      return;
    }
    const nowDate = new Date().toISOString().slice(0, 10);
    const approvedConfig: MieeConfig = {
      ...draft,
      status: 'aprobado',
      approvalDate: draft.approvalDate || nowDate,
      approvedBy: actorName,
      approvedAt: nowDate,
      updatedBy: actorName,
      updatedAt: nowDate,
      changeLog: [
        {
          at: nowDate,
          actor: actorName,
          role: activeRole,
          action: 'Aprobación y activación MIEE',
          summary: `Versión ${draft.version} aprobada con Acta N.º ${draft.actaNumber}. Vigencia ${draft.validityPeriod}.`,
        },
        ...(draft.changeLog ?? []),
      ].slice(0, 15),
    };
    updateMieeConfig(approvedConfig);
    notify(`MIEE aprobado y activado con Acta N.º ${approvedConfig.actaNumber}.`);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Scale className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              Configuración del modelo de evaluación institucional (MIEE)
            </h2>
            <span
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                draft.status === 'aprobado'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {draft.status === 'aprobado' ? 'Aprobado y Vigente' : 'En Borrador'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {state.institutionName} · Año Lectivo {state.academicYear} · Perfil activo:{' '}
            <strong className="text-slate-700">{USER_ROLE_LABELS[activeRole]}</strong> (oculto
            para docentes, estudiantes y representantes).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(canEditDoc || canEditRules) && (
            <button
              type="button"
              onClick={handleSaveDraft}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Guardar Cambios</span>
            </button>
          )}
          {canApprove ? (
            <button
              type="button"
              onClick={handleApproveAndActivate}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Aprobar y Activar MIEE</span>
            </button>
          ) : (
            <span className="px-3 py-1.5 text-[11px] font-medium text-slate-500 bg-slate-50 border border-slate-200 rounded-lg inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              <span>Aprobación reservada a Rectorado</span>
            </span>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            feedback.tone === 'err'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.tone === 'err' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Normative validation warnings */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((w, idx) => (
            <div
              key={`${w.title}-${idx}`}
              className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                w.severity === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">{w.title}</div>
                <div className="mt-0.5 opacity-90">{w.detail}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1. Institutional document & acta */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <FileText className="w-4 h-4 text-blue-700" />
          <span>1. Respaldo Documental del MIEE y Control de Versiones</span>
          {!canEditDoc && <Lock className="w-3 h-3 text-slate-400" />}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="md:col-span-2">
            <label className="block text-slate-600 font-medium mb-1">
              Documento MIEE Aprobado
            </label>
            <input
              type="text"
              disabled={!canEditDoc}
              value={draft.documentTitle}
              onChange={(e) => setDraft({ ...draft, documentTitle: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-1">
              N.º de Acta de Aprobación
            </label>
            <input
              type="text"
              disabled={!canEditDoc}
              placeholder="Ej. ACTA-JGA-2026-004"
              value={draft.actaNumber}
              onChange={(e) => setDraft({ ...draft, actaNumber: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-1">Vigencia</label>
            <input
              type="text"
              disabled={!canEditDoc}
              value={draft.validityPeriod}
              onChange={(e) => setDraft({ ...draft, validityPeriod: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-1">
              Fecha de Aprobación / Entrada en Vigor
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                disabled={!canEditDoc}
                value={draft.approvalDate}
                onChange={(e) => setDraft({ ...draft, approvalDate: e.target.value })}
                className="w-full px-2 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
              />
              <input
                type="date"
                disabled={!canEditDoc}
                value={draft.effectiveDate}
                onChange={(e) => setDraft({ ...draft, effectiveDate: e.target.value })}
                className="w-full px-2 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-1">Versión</label>
            <input
              type="text"
              disabled={!canEditDoc}
              value={draft.version}
              onChange={(e) => setDraft({ ...draft, version: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-slate-600 font-medium mb-1">
              Niveles y Oferta Educativa
            </label>
            <input
              type="text"
              disabled={!canEditDoc}
              value={draft.levelsSummary}
              onChange={(e) => setDraft({ ...draft, levelsSummary: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
            />
          </div>
        </div>
        {draft.approvedBy && (
          <p className="text-[11px] text-emerald-700 font-medium">
            Aprobado por: {draft.approvedBy} ({draft.approvedAt}) · Acta N.º {draft.actaNumber}
          </p>
        )}
      </div>

      {/* 2. Weights & scales */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Scale className="w-4 h-4 text-blue-700" />
            <span>2. Ponderaciones y Escalas (Formativo {formativeSum}% / Sumativo {summativeSum}%)</span>
            {!canEditRules && (
              <span className="text-[11px] font-normal text-slate-500 inline-flex items-center gap-1">
                <Lock className="w-3 h-3" /> Solo lectura para {USER_ROLE_LABELS[activeRole]}
              </span>
            )}
          </div>
          <span
            className={`text-xs font-mono font-semibold tabular-nums ${
              totalSum === 100 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            Suma total: {totalSum}%
          </span>
        </div>

        <p className="text-[11px] text-slate-500">
          Andes College MIEE 2026–2030 (Básica Media, Superior y BGU): el{' '}
          <strong className="text-slate-700">Proyecto Interdisciplinar forma parte del 30% Sumativo</strong>{' '}
          (no es un 10% independiente).
        </p>

        {canEditRules && (
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                'loei_trimestral_70_30',
                'clasico_quimestral_80_20',
                'competencias_60_40',
              ] as LawPresetId[]
            ).map((presetKey) => {
              const preset = LAW_PRESETS[presetKey];
              const isSelected = state.evaluationModel.presetId === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => applyLawPreset(presetKey)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset.lawReferenceName}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {ACTIVITY_TYPE_ORDER.map((key) => {
            const isSummative = key === 'interdisciplinar' || key === 'examen';
            return (
              <div key={key} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <label className="block text-[11px] font-medium text-slate-700 mb-1 truncate">
                  {ACTIVITY_TYPE_LABELS[key]}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canEditRules}
                  value={weights[key]}
                  onChange={(e) => handleWeightChange(key, Number(e.target.value))}
                  className="w-full px-2 py-1 text-sm font-mono bg-white disabled:bg-slate-100 border border-slate-200 rounded-md tabular-nums"
                />
                <span className="block text-[10px] text-slate-500 mt-1">
                  {isSummative ? 'Sumativo (30%)' : 'Formativo (70%)'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {(
            [
              {
                id: 'insumo_adicional' as MieeReinforcementMode,
                title: 'Opción A (RAT Formativo): Insumo Adicional',
                desc: 'Conserva intacta la nota baja original como respaldo y suma un insumo de refuerzo al bloque (tope 7,00 cuando el promedio previo era < 7,00).',
              },
              {
                id: 'promedio_insumo_tope_7' as MieeReinforcementMode,
                title: 'Opción B (RAT Formativo): Promedio sobre Insumo (Tope 7,00)',
                desc: 'Mantiene la cantidad de insumos y registra el promedio truncado inicial + refuerzo, guardando la nota original en observación.',
              },
            ]
          ).map((opt) => {
            const activeMode =
              state.evaluationModel.mieeReinforcementMode ?? 'insumo_adicional';
            const selected = activeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!canEditRules}
                onClick={() =>
                  updateEvaluationModel({
                    ...state.evaluationModel,
                    mieeReinforcementMode: opt.id,
                  })
                }
                className={`text-left p-3 rounded-lg border transition-colors ${
                  selected
                    ? 'bg-blue-50/70 border-blue-600'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                } disabled:cursor-not-allowed`}
              >
                <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Differentiated recovery/improvement rules */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <div className="text-xs font-semibold text-slate-800">
          3. Procedimientos Diferenciados de Mejora y Refuerzo (sin selección libre por docente)
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
          {/* A) Formativa */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
            <div className="font-semibold text-slate-900">A) Mejora Formativa</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Máx. / trimestre</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  disabled={!canEditRules}
                  value={draft.formativeMaxPerTrimester}
                  onChange={(e) =>
                    setDraft({ ...draft, formativeMaxPerTrimester: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Máx. / año</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  disabled={!canEditRules}
                  value={draft.formativeMaxPerYear}
                  onChange={(e) =>
                    setDraft({ ...draft, formativeMaxPerYear: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">
                  Evidencias (7,00–8,99)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  disabled={!canEditRules}
                  value={draft.formativeEvidenceCountMid}
                  onChange={(e) =>
                    setDraft({ ...draft, formativeEvidenceCountMid: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">
                  Evidencias (0,01–6,99)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  disabled={!canEditRules}
                  value={draft.formativeEvidenceCountLow}
                  onChange={(e) =>
                    setDraft({ ...draft, formativeEvidenceCountLow: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Se gestiona separada del refuerzo por alerta temprana del Art. 10.
            </p>
          </div>

          {/* B) Sumativa directa */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
            <div className="font-semibold text-slate-900">B) Mejora Directa Sumativa</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Tope máximo</label>
                <input
                  type="number"
                  step="0.01"
                  min={7}
                  max={10}
                  disabled={!canEditRules}
                  value={draft.summativeDirectCap}
                  onChange={(e) =>
                    setDraft({ ...draft, summativeDirectCap: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Días solicitud</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  disabled={!canEditRules}
                  value={draft.summativeDirectRequestBusinessDays}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      summativeDirectRequestBusinessDays: Number(e.target.value),
                    })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Máx. / materia</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  disabled={!canEditRules}
                  value={draft.summativeDirectMaxPerSubject}
                  onChange={(e) =>
                    setDraft({ ...draft, summativeDirectMaxPerSubject: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Máx. global / año</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  disabled={!canEditRules}
                  value={draft.summativeDirectMaxOverall}
                  onChange={(e) =>
                    setDraft({ ...draft, summativeDirectMaxOverall: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Rango: &gt; 7,00 y &lt; 9,00. Fórmula: (inicial + adicional) / 2.
            </p>
          </div>

          {/* C) Sumativa con refuerzo */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
            <div className="font-semibold text-slate-900">
              C) Sumativa con Refuerzo Pedagógico
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] text-slate-600 mb-0.5">Fórmula aplicada</label>
                <select
                  disabled={!canEditRules}
                  value={draft.summativeReinfFormula}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      summativeReinfFormula: e.target.value as MieeSummativeReinfFormula,
                    })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 text-[11px]"
                >
                  <option value="promedio_2">
                    Promedio 2 notas (Art. 13 AM 2026-00082-A) — Válida
                  </option>
                  <option value="promedio_3_miee_644">
                    Promedio 3 notas (MIEE §6.4.4 — Conflicto normativo)
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Tope máximo</label>
                <input
                  type="number"
                  step="0.01"
                  min={1}
                  max={10}
                  disabled={!canEditRules}
                  value={draft.summativeReinfCap}
                  onChange={(e) =>
                    setDraft({ ...draft, summativeReinfCap: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">
                  Días aplicación
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  disabled={!canEditRules}
                  value={draft.summativeReinfApplyDays}
                  onChange={(e) =>
                    setDraft({ ...draft, summativeReinfApplyDays: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Máx. / materia</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  disabled={!canEditRules}
                  value={draft.summativeReinfMaxPerSubject}
                  onChange={(e) =>
                    setDraft({ ...draft, summativeReinfMaxPerSubject: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-0.5">Máx. global / año</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  disabled={!canEditRules}
                  value={draft.summativeReinfMaxOverall}
                  onChange={(e) =>
                    setDraft({ ...draft, summativeReinfMaxOverall: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1 border border-slate-200 rounded bg-white disabled:bg-slate-100 font-mono"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Rango: 0,01–6,99. Excluye supletorio. Nota exacta 7,00 va a revisión institucional.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            disabled={!canEditRules}
            checked={draft.preserveOriginalIfLower}
            onChange={(e) => setDraft({ ...draft, preserveOriginalIfLower: e.target.checked })}
            className="rounded border-slate-300 text-blue-700"
          />
          <span>
            Conservar la calificación original si el resultado de la mejora resulta inferior.
          </span>
        </label>
      </div>

      {/* 4. 3-level Early Alert rules */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <ShieldAlert className="w-4 h-4 text-amber-600" />
          <span>4. Alertas Tempranas de 3 Niveles (MIEE Andes College §7.4 y §7.5)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-lg space-y-1">
            <div className="font-semibold text-blue-900">Nivel 1 — Alerta preventiva</div>
            <div className="text-[11px] text-blue-800">
              Primera evidencia de dificultad. Responsable: <strong>Docente</strong>.
            </div>
          </div>
          <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-lg space-y-1">
            <div className="font-semibold text-amber-900">
              Nivel 2 — Intervención institucional
            </div>
            <div className="text-[11px] text-amber-800">
              Dificultad persistente o incumplimientos. Responsables:{' '}
              <strong>Docente, Tutor y Coordinación</strong>.
            </div>
          </div>
          <div className="p-3 bg-red-50/60 border border-red-200 rounded-lg space-y-1">
            <div className="font-semibold text-red-900">Nivel 3 — Apoyo especializado</div>
            <div className="text-[11px] text-red-800">
              Sin progreso tras intervención. Responsables:{' '}
              <strong>Rectorado, Coordinación, DECE y Familia</strong>.
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              Actividades consecutivas no presentadas
            </label>
            <input
              type="number"
              min={1}
              max={10}
              disabled={!canEditRules}
              value={draft.alertMissingConsecutive}
              onChange={(e) =>
                setDraft({ ...draft, alertMissingConsecutive: Number(e.target.value) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              Actividades acumuladas no presentadas
            </label>
            <input
              type="number"
              min={1}
              max={15}
              disabled={!canEditRules}
              value={draft.alertMissingAccumulated}
              onChange={(e) =>
                setDraft({ ...draft, alertMissingAccumulated: Number(e.target.value) })
              }
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              Rango cualitativo alerta (Prep./Elemental)
            </label>
            <input
              type="text"
              disabled={!canEditRules}
              value={draft.alertQualitativeRange}
              onChange={(e) => setDraft({ ...draft, alertQualitativeRange: e.target.value })}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 font-mono"
            />
          </div>
        </div>
      </div>

      {/* 5. Version / change history */}
      {Array.isArray(draft.changeLog) && draft.changeLog.length > 0 && (
        <div className="space-y-2 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <History className="w-4 h-4 text-slate-500" />
            <span>Historial de Versiones y Cambios</span>
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/40 max-h-40 overflow-y-auto">
            {draft.changeLog.map((entry, idx) => (
              <div key={`${entry.at}-${idx}`} className="p-2.5 text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <span className="font-semibold text-slate-800">{entry.action}</span>{' '}
                  <span className="text-slate-500">· {entry.actor} ({USER_ROLE_LABELS[entry.role]})</span>
                  <div className="text-slate-600">{entry.summary}</div>
                </div>
                <span className="font-mono text-slate-400 shrink-0">{entry.at}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
