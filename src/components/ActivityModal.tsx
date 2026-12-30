import React, { useEffect, useState } from 'react';
import {
  Camera,
  Video,
  Mic,
  Paperclip,
  Sparkles,
  X,
  Bold,
  Italic,
  List,
  Image as ImageIcon,
  FileAudio,
  Cpu,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_ORDER,
} from '../utils/evaluation';
import { ActivityType, Course, Subject } from '../types/education';

interface ActivityModalProps {
  courses: Course[];
  subjects?: Subject[];
  initialCourseId: string;
  initialSubjectId: string;
  lockedCourseId?: string;
  isOpen: boolean;
  onClose: () => void;
}

export const ActivityModal: React.FC<ActivityModalProps> = ({
  courses,
  subjects,
  initialCourseId,
  initialSubjectId,
  lockedCourseId,
  isOpen,
  onClose,
}) => {
  const { state, createActivity } = useSchool();
  const availableSubjects = subjects ?? state.subjects;
  const lockedCourse = lockedCourseId
    ? courses.find((c) => c.id === lockedCourseId)
    : undefined;
  const displayCourses = lockedCourse ? [lockedCourse] : courses;
  const isCourseLocked = Boolean(lockedCourse) || displayCourses.length === 1;

  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([
    lockedCourse?.id || initialCourseId || displayCourses[0]?.id || '',
  ]);
  const courseSubjects = availableSubjects.filter((s) =>
    selectedCourseIds.includes(s.courseId)
  );
  const [subjectId, setSubjectId] = useState<string>(
    initialSubjectId || courseSubjects[0]?.id || ''
  );

  useEffect(() => {
    if (!isOpen) return;
    const targetCourseId = lockedCourse?.id || initialCourseId || displayCourses[0]?.id || '';
    setSelectedCourseIds(targetCourseId ? [targetCourseId] : []);
    const matchingSubs = availableSubjects.filter((s) => s.courseId === targetCourseId);
    setSubjectId(
      initialSubjectId && matchingSubs.some((s) => s.id === initialSubjectId)
        ? initialSubjectId
        : matchingSubs[0]?.id || ''
    );
  }, [isOpen, lockedCourse?.id, initialCourseId, initialSubjectId]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ActivityType>('tarea');
  const [periodId, setPeriodId] = useState<string>(state.activePeriodId);
  const [pubDate, setPubDate] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [activeTab, setActiveTab] = useState<'general' | 'foro'>('general');
  const [activityMode, setActivityMode] = useState<'virtual' | 'presencial'>('virtual');
  const [allowLateSubmissions, setAllowLateSubmissions] = useState(false);
  const [showGradeToStudent, setShowGradeToStudent] = useState(true);
  const [sendToAll, setSendToAll] = useState(true);
  const [description, setDescription] = useState('');
  const [aiAssistantPrompt, setAiAssistantPrompt] = useState('');
  const [showAiPrompt, setShowAiPrompt] = useState(false);

  if (!isOpen) return null;

  const activeSubjectTemplate =
    courseSubjects.find((s) => s.id === subjectId) ?? courseSubjects[0];

  const handleToggleCourse = (cId: string) => {
    setSelectedCourseIds((prev) => {
      const next = prev.includes(cId)
        ? prev.filter((id) => id !== cId)
        : [...prev, cId];
      if (next.length > 0 && !next.some((id) => availableSubjects.some((s) => s.courseId === id && s.id === subjectId))) {
        const firstSub = availableSubjects.find((s) => next.includes(s.courseId));
        if (firstSub) setSubjectId(firstSub.id);
      }
      return next;
    });
  };

  const handleAiGenerate = () => {
    if (!aiAssistantPrompt.trim()) return;
    const generated = `Generado por Asistente de IA: ${aiAssistantPrompt.trim()}. Instrucciones detalladas: 1. Leer el material base. 2. Desarrollar la práctica en laboratorio o simulador. 3. Entregar evidencia fotográfica o archivo de código.`;
    setDescription((prev) => (prev ? `${prev}\n${generated}` : generated));
    setAiAssistantPrompt('');
    setShowAiPrompt(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || selectedCourseIds.length === 0) return;

    const templateSubject =
      availableSubjects.find((s) => s.id === subjectId) ?? courseSubjects[0];

    for (const cId of selectedCourseIds) {
      const sub =
        availableSubjects.find((s) => s.courseId === cId && s.id === templateSubject?.id) ||
        availableSubjects.find(
          (s) =>
            s.courseId === cId &&
            templateSubject &&
            s.name.toLowerCase() === templateSubject.name.toLowerCase()
        ) ||
        availableSubjects.find((s) => s.courseId === cId);

      if (!sub) continue;

      createActivity({
        courseId: cId,
        subjectId: sub.id,
        periodId,
        title: title.trim(),
        description: description.trim() || 'Actividad creada desde el panel docente.',
        type,
        dueDate: dueDate.slice(0, 10),
        maxScore: state.evaluationModel.scaleMax,
        published: true,
      });
    }

    setTitle('');
    setDescription('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Top Bar */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-base font-display font-semibold">
              Nueva Tarea / Actividad Evaluativa
            </h2>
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

        {/* Modal Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Row 1: Title, Courses, Insumo */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Título / Tema <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Práctica de Algoritmos y Matrices"
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50/50"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {isCourseLocked ? 'Curso Destino' : 'Cursos Destino (Selecciona uno o varios)'}
              </label>
              {isCourseLocked ? (
                <div className="p-2.5 border border-slate-200 rounded-xl bg-slate-50/70">
                  {displayCourses.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-2 text-xs font-semibold text-slate-900"
                    >
                      <input
                        type="checkbox"
                        checked
                        readOnly
                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700"
                      />
                      <span className="truncate">{c.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="max-h-28 overflow-y-auto p-2 border border-slate-200 rounded-xl bg-slate-50/50 space-y-1">
                  {displayCourses.map((c) => {
                    const checked = selectedCourseIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer hover:bg-slate-100 p-1 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleCourse(c.id)}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700"
                        />
                        <span className="truncate">{c.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Insumo (70% / 30%)
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ActivityType)}
                className="w-full px-3 py-2.5 text-sm font-medium border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ACTIVITY_TYPE_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {ACTIVITY_TYPE_LABELS[key]} ({state.evaluationModel.weights[key]}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Asignatura, Trimestre, Pub Date, Due Date */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Asignatura
              </label>
              <select
                value={activeSubjectTemplate?.id ?? ''}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {courseSubjects.map((s) => {
                  const crs = courses.find((c) => c.id === s.courseId);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {crs ? ` (${crs.shortName})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Trimestre / Periodo
              </label>
              <select
                value={periodId}
                onChange={(e) => setPeriodId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {state.periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Fecha de Publicación
              </label>
              <input
                type="datetime-local"
                value={pubDate}
                onChange={(e) => setPubDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-mono border border-slate-200 rounded-xl tabular-nums bg-slate-50/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Fecha de Entrega Límite
              </label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-mono border border-slate-200 rounded-xl tabular-nums bg-slate-50/50"
              />
            </div>
          </div>

          {/* Tabs: General | Foro */}
          <div className="border-b border-slate-200 flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('general')}
              className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
                activeTab === 'general'
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              General
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('foro')}
              className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
                activeTab === 'foro'
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Foro de Discusión
            </button>
          </div>

          {activeTab === 'general' ? (
            <div className="space-y-4">
              {/* Options Box */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Tipo de Actividad Virtual/Presencial
                  </label>
                  <select
                    value={activityMode}
                    onChange={(e) =>
                      setActivityMode(e.target.value as 'virtual' | 'presencial')
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="virtual">Virtual (plataforma)</option>
                    <option value="presencial">Presencial (en clase)</option>
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {activityMode === 'virtual'
                      ? 'Virtual: Los estudiantes adjuntan archivos/evidencias en la plataforma.'
                      : 'Presencial: Calificación directa por el docente en aula.'}
                  </p>
                </div>

                <div className="flex flex-col justify-center space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowLateSubmissions}
                      onChange={(e) => setAllowLateSubmissions(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-blue-700"
                    />
                    <span>Entregas atrasadas</span>
                  </label>
                  <p className="text-[10px] text-slate-500 pl-6">
                    Permite enviar fuera de la fecha límite.
                  </p>
                </div>

                <div className="flex flex-col justify-center space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showGradeToStudent}
                      onChange={(e) => setShowGradeToStudent(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-blue-700"
                    />
                    <span>Mostrar calificación</span>
                  </label>
                  <p className="text-[10px] text-slate-500 pl-6">
                    Visible para el estudiante en la plataforma.
                  </p>
                </div>
              </div>

              {/* Send to all */}
              <div className="bg-blue-50/60 border border-blue-200 p-3.5 rounded-xl flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 text-xs font-medium text-blue-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendToAll}
                    onChange={(e) => setSendToAll(e.target.checked)}
                    className="w-4 h-4 rounded border-blue-300 text-blue-700"
                  />
                  <span>Enviar a todos los alumnos y padres en tiempo real</span>
                </label>
                <span className="text-[11px] text-blue-700 font-mono">Notificación PWA</span>
              </div>

              {/* Description / Instructions Rich Editor Mockup */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Descripción / Instrucciones de la Tarea:
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDescription((prev) => `${prev}\n[Foto adjuntada]`)
                      }
                      className="px-2.5 py-1 text-[11px] font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg inline-flex items-center gap-1 shadow-xs"
                    >
                      <Camera className="w-3 h-3" />
                      <span>Tomar Foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDescription((prev) => `${prev}\n[Video de referencia adjuntado]`)
                      }
                      className="px-2.5 py-1 text-[11px] font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg inline-flex items-center gap-1 shadow-xs"
                    >
                      <Video className="w-3 h-3" />
                      <span>Grabar Video</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDescription((prev) => `${prev}\n[Nota de voz adjuntada]`)
                      }
                      className="px-2.5 py-1 text-[11px] font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg inline-flex items-center gap-1 shadow-xs"
                    >
                      <Mic className="w-3 h-3" />
                      <span>Grabar Audio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDescription((prev) => `${prev}\n[Archivo adjunto.pdf]`)
                      }
                      className="px-2.5 py-1 text-[11px] font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1 shadow-xs"
                    >
                      <Paperclip className="w-3 h-3" />
                      <span>Agregar Archivo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAiPrompt((v) => !v)}
                      className="px-2.5 py-1 text-[11px] font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-lg inline-flex items-center gap-1 shadow-xs"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Asistente IA</span>
                    </button>
                  </div>
                </div>

                {showAiPrompt && (
                  <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-purple-700 shrink-0" />
                    <input
                      type="text"
                      value={aiAssistantPrompt}
                      onChange={(e) => setAiAssistantPrompt(e.target.value)}
                      placeholder="Ej. Redactar instrucciones para un taller de robótica con Arduino..."
                      className="flex-1 px-3 py-1.5 text-xs bg-white border border-purple-200 rounded-lg focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAiGenerate}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-purple-700 hover:bg-purple-800 rounded-lg whitespace-nowrap"
                    >
                      Generar con IA
                    </button>
                  </div>
                )}

                {/* Rich Text Toolbar Mockup */}
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                  <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2 text-slate-600 text-xs">
                    <span className="font-semibold text-slate-700 pr-2 border-r border-slate-200">
                      Edit
                    </span>
                    <span className="pr-2 border-r border-slate-200">View</span>
                    <span className="pr-2 border-r border-slate-200">Format</span>
                    <button type="button" aria-label="Negrita" className="p-1 hover:bg-slate-200 rounded"><Bold className="w-3.5 h-3.5" /></button>
                    <button type="button" aria-label="Cursiva" className="p-1 hover:bg-slate-200 rounded"><Italic className="w-3.5 h-3.5" /></button>
                    <button type="button" aria-label="Lista" className="p-1 hover:bg-slate-200 rounded"><List className="w-3.5 h-3.5" /></button>
                    <button type="button" aria-label="Imagen" className="p-1 hover:bg-slate-200 rounded"><ImageIcon className="w-3.5 h-3.5" /></button>
                    <button type="button" aria-label="Audio" className="p-1 hover:bg-slate-200 rounded"><FileAudio className="w-3.5 h-3.5" /></button>
                  </div>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Escribe las instrucciones detalladas de la actividad..."
                    className="w-full p-3 text-sm bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <p className="text-sm font-medium text-slate-800">
                Foro de discusión para la actividad
              </p>
              <p className="text-xs text-slate-500">
                Los estudiantes podrán debatir y publicar consultas directamente sobre esta tarea.
              </p>
            </div>
          )}

          {/* Modal Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cerrar
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors shadow-lg shadow-blue-700/25"
            >
              Publicar Actividad y Notificar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
