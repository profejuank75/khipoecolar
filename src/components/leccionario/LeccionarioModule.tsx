import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Gauge,
  Lock,
  Plus,
  Repeat,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { useLeccionario } from '../../hooks/useLeccionario';
import {
  DayOfWeek,
  EarlyAlertPrefill,
  TeacherProfile,
  USER_ROLE_LABELS,
  UserRole,
  isManagementRole,
} from '../../types/education';
import {
  LessonRecord,
  canManageLeccionarioConfig,
  checkLessonRegistrationRestriction,
  formatCutoffLabel,
  getDayOfWeekFromISO,
  getLocalTodayISO,
  getWeekRangeLabel,
} from '../../types/leccionario';
import {
  InstitutionalEvent,
  loadInstitutionalEvents,
  subscribeInstitutionalEvents,
} from '../../data/institutionalSchedule';
import { DAYS_OF_WEEK, SCHOOL_TIME_BLOCKS } from '../../utils/evaluation';
import { Avatar } from '../Avatar';
import { LessonFormPanel } from './LessonFormPanel';
import { ReplacementFlowPanel } from './ReplacementFlowPanel';
import { DocumentsPanel } from './DocumentsPanel';
import { RatSignalsPanel, ReportsPanel } from './ReportsAndRatSignalsPanel';

type LeccionarioTab =
  | 'registrar'
  | 'reemplazo'
  | 'carga'
  | 'documentos'
  | 'reportes'
  | 'senales'
  | 'config';

const normalizeTeacherKey = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

interface LeccionarioModuleProps {
  currentTeacher: TeacherProfile;
  activeRole: UserRole;
  onActivateEarlyAlert?: (prefill: EarlyAlertPrefill) => void;
  onNavigateSection?: (section: string) => void;
}

export const LeccionarioModule: React.FC<LeccionarioModuleProps> = ({
  currentTeacher,
  activeRole,
  onActivateEarlyAlert,
  onNavigateSection,
}) => {
  const { state } = useSchool();
  const {
    lecState,
    saveLessonRecord,
    saveDocument,
    addDocumentReview,
    deleteDocument,
    saveVisit,
    deleteVisit,
    updateConfig,
    importLeccionarioJson,
  } = useLeccionario();

  const isManager = isManagementRole(activeRole);
  const canConfig = canManageLeccionarioConfig(activeRole);

  const [tab, setTab] = useState<LeccionarioTab>('registrar');
  const [selectedDate, setSelectedDate] = useState(() => getLocalTodayISO());
  const [now, setNow] = useState(() => new Date());
  const [institutionalEvents, setInstitutionalEvents] = useState<InstitutionalEvent[]>(() =>
    loadInstitutionalEvents()
  );
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(currentTeacher.id);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return subscribeInstitutionalEvents((updated) => {
      setInstitutionalEvents(updated);
    });
  }, []);

  const institutionalHolidayMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of institutionalEvents) {
      if (ev.category === 'Feriados' && !map.has(ev.date)) {
        map.set(ev.date, ev.title);
      }
    }
    return map;
  }, [institutionalEvents]);

  const todayISO = getLocalTodayISO(now);
  const todayRestriction = useMemo(
    () =>
      checkLessonRegistrationRestriction(
        todayISO,
        lecState.config,
        institutionalHolidayMap.get(todayISO),
        now
      ),
    [todayISO, lecState.config, institutionalHolidayMap, now]
  );
  const [activeSlot, setActiveSlot] = useState<{
    day: DayOfWeek;
    date: string;
    courseId: string;
    subjectId: string;
    blockIndex: number;
    existing?: LessonRecord;
  } | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Config draft helpers
  const [newCause, setNewCause] = useState('');
  const [newHolDate, setNewHolDate] = useState('');
  const [newHolLabel, setNewHolLabel] = useState('');
  const [formatsInput, setFormatsInput] = useState(
    lecState.config.allowedDocFormats.join(', ')
  );
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4500);
  };

  const viewTeacherId = isManager ? selectedTeacherId : currentTeacher.id;
  const weekRange = useMemo(() => getWeekRangeLabel(selectedDate), [selectedDate]);

  const dateForDay = useMemo(() => {
    const startParts = weekRange.start.split('-').map(Number);
    const base = new Date(startParts[0], startParts[1] - 1, startParts[2]);
    const map = {} as Record<DayOfWeek, string>;
    DAYS_OF_WEEK.forEach((d, idx) => {
      const dt = new Date(base);
      dt.setDate(base.getDate() + idx);
      map[d] = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
    });
    return map;
  }, [weekRange.start]);

  const viewTeacherProfile = useMemo(
    () => state.teachers.find((t) => t.id === viewTeacherId) ?? currentTeacher,
    [state.teachers, viewTeacherId, currentTeacher]
  );

  const getOfficialSlotsForTeacher = useMemo(() => {
    return (teacher: TeacherProfile) => {
      const normName = normalizeTeacherKey(teacher.fullName);
      const subIds = new Set(
        state.subjects
          .filter(
            (s) =>
              s.teacherId === teacher.id ||
              (normName.length > 3 && normalizeTeacherKey(s.teacherName) === normName)
          )
          .map((s) => s.id)
      );
      return state.schedule.filter(
        (sl) =>
          subIds.has(sl.subjectId) ||
          (normName.length > 3 && normalizeTeacherKey(sl.teacherName) === normName)
      );
    };
  }, [state.subjects, state.schedule]);

  const teacherScheduleSlots = useMemo(
    () => getOfficialSlotsForTeacher(viewTeacherProfile),
    [getOfficialSlotsForTeacher, viewTeacherProfile]
  );

  const approvedDocs = useMemo(
    () => lecState.documents.filter((d) => !d.isConfidential && d.status === 'aprobado'),
    [lecState.documents]
  );

  // Weekly homework / material counts per course
  const courseWorkloadRows = useMemo(() => {
    const ordered = [...state.courses].sort((a, b) => a.order - b.order);
    return ordered.map((course) => {
      const weekLessons = lecState.lessons.filter(
        (l) =>
          l.courseId === course.id &&
          l.date >= weekRange.start &&
          l.date <= weekRange.end
      );
      const homeworkCount = weekLessons.filter((l) => Boolean(l.homeworkText?.trim())).length;
      const materialsCount = weekLessons.filter((l) => Boolean(l.materialText?.trim())).length;
      const available = Math.max(
        0,
        lecState.config.maxHomeworkPerCoursePerWeek - homeworkCount
      );
      const status: 'Disponible' | 'Revisar' | 'Límite' =
        homeworkCount >= lecState.config.maxHomeworkPerCoursePerWeek
          ? 'Límite'
          : homeworkCount >= Math.max(1, lecState.config.maxHomeworkPerCoursePerWeek - 1)
            ? 'Revisar'
            : 'Disponible';
      return { course, homeworkCount, materialsCount, available, status };
    });
  }, [state.courses, lecState.lessons, lecState.config, weekRange]);

  const handleOpenCell = (day: DayOfWeek, blockIndex: number) => {
    const slot = teacherScheduleSlots.find((s) => s.day === day && s.blockIndex === blockIndex);
    if (!slot) return;
    const cellDate = dateForDay[day];
    const existing = lecState.lessons.find(
      (l) =>
        l.date === cellDate &&
        l.courseId === slot.courseId &&
        l.blockIndexes.includes(blockIndex)
    );
    setActiveSlot({
      day,
      date: cellDate,
      courseId: slot.courseId,
      subjectId: slot.subjectId,
      blockIndex,
      existing,
    });
  };

  const consecutiveCandidates = useMemo(() => {
    if (!activeSlot) return [];
    const sameDayCourseSub = teacherScheduleSlots
      .filter(
        (s) =>
          s.day === activeSlot.day &&
          s.courseId === activeSlot.courseId &&
          s.subjectId === activeSlot.subjectId
      )
      .map((s) => s.blockIndex)
      .sort((a, b) => a - b);

    // Find contiguous run containing activeSlot.blockIndex
    const pos = sameDayCourseSub.indexOf(activeSlot.blockIndex);
    if (pos < 0) return [activeSlot.blockIndex];
    const run = [activeSlot.blockIndex];
    for (let i = pos - 1; i >= 0; i--) {
      if (sameDayCourseSub[i] === run[0] - 1) run.unshift(sameDayCourseSub[i]);
      else break;
    }
    for (let i = pos + 1; i < sameDayCourseSub.length; i++) {
      if (sameDayCourseSub[i] === run[run.length - 1] + 1) run.push(sameDayCourseSub[i]);
      else break;
    }
    return run;
  }, [activeSlot, teacherScheduleSlots]);

  const activeHoliday = useMemo(() => {
    const targetDate = activeSlot?.date ?? selectedDate;
    return lecState.config.holidays.find((h) => h.date === targetDate);
  }, [lecState.config.holidays, activeSlot?.date, selectedDate]);

  const navItems: { id: LeccionarioTab; label: string; icon: React.ElementType }[] = [
    { id: 'registrar', label: 'Horario y Clase', icon: Calendar },
    { id: 'reemplazo', label: 'Reemplazos', icon: Repeat },
    { id: 'carga', label: 'Carga Académica', icon: Gauge },
    { id: 'documentos', label: 'Documentos', icon: FileText },
    { id: 'reportes', label: 'Reportes y Visitas', icon: BarChart3 },
    { id: 'senales', label: 'Señales RAT', icon: ShieldAlert },
    ...(canConfig ? [{ id: 'config' as LeccionarioTab, label: 'Configuración', icon: Settings }] : []),
  ];

  const handleExportLeccionario = () => {
    const blob = new Blob(
      [JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data: lecState }, null, 2)],
      { type: 'application/json;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leccionario_khipuescolar_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Respaldo del Leccionario descargado (.json).');
  };

  const handleImportLeccionario = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = importLeccionarioJson(JSON.parse(String(reader.result ?? '')));
        showToast(res.message, res.ok ? 'ok' : 'err');
      } catch {
        showToast('Archivo JSON inválido.', 'err');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const weekLessonsCount = lecState.lessons.filter(
    (l) => l.date >= weekRange.start && l.date <= weekRange.end && l.status === 'registrada'
  ).length;
  const activeDay = getDayOfWeekFromISO(selectedDate);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Sidebar matching TeacherCoursesView / CoordinatorWorkload */}
      <aside className="lg:col-span-3 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <Avatar
              name={currentTeacher.fullName}
              src={currentTeacher.avatarUrl}
              size="md"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {currentTeacher.fullName}
              </div>
              <div className="text-xs text-slate-500">{USER_ROLE_LABELS[activeRole]}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-center">
            <div className="p-2 rounded-lg bg-slate-50">
              <div className="text-base font-bold text-slate-900 tabular-nums">
                {teacherScheduleSlots.length}
              </div>
              <div className="text-[11px] text-slate-500">Bloques/sem</div>
            </div>
            <div className="p-2 rounded-lg bg-emerald-50">
              <div className="text-base font-bold text-emerald-800 tabular-nums">
                {weekLessonsCount}
              </div>
              <div className="text-[11px] text-emerald-700">Registradas</div>
            </div>
          </div>

          <nav className="space-y-1 pt-2 border-t border-slate-100">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id !== 'registrar') setActiveSlot(null);
                  }}
                  className={`w-full px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-2.5 transition-colors text-left ${
                    active
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {onNavigateSection && (
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onNavigateSection('horarios')}
                className="w-full px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg flex items-center gap-2"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                <span>Editar horario manual</span>
              </button>
            </div>
          )}
        </div>

        {/* Backup controls */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Respaldo Leccionario
          </div>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportLeccionario}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportLeccionario}
            className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar (.json)</span>
          </button>
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="w-full px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg inline-flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Importar (.json)</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="lg:col-span-9 space-y-5 min-w-0">
        {/* Clean Module Header */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
              Leccionario Digital · {state.institutionName}
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Semana del <span className="font-mono">{weekRange.start}</span> al{' '}
              <span className="font-mono">{weekRange.end}</span> · Día de referencia: {activeDay}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isManager && tab === 'registrar' && (
              <select
                value={selectedTeacherId}
                onChange={(e) => {
                  setSelectedTeacherId(e.target.value);
                  setActiveSlot(null);
                }}
                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg max-w-[260px]"
              >
                {state.teachers
                  .slice()
                  .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'))
                  .map((t) => {
                    const count = getOfficialSlotsForTeacher(t).length;
                    return (
                      <option key={t.id} value={t.id}>
                        {t.fullName} ({count} h)
                      </option>
                    );
                  })}
              </select>
            )}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        {toast && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              toast.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        )}

        {/* TAB 1: Horario & Registrar Clase */}
        {tab === 'registrar' && (
          <div className="space-y-4">
            {activeSlot && (() => {
              const course = state.courses.find((c) => c.id === activeSlot.courseId);
              const subject = state.subjects.find((s) => s.id === activeSlot.subjectId);
              if (!course || !subject) return null;
              const studentsInCourse = state.students.filter(
                (st) => st.courseId === course.id
              );
              const rowMetrics = courseWorkloadRows.find((r) => r.course.id === course.id);
              const holiday = lecState.config.holidays.find(
                (h) => h.date === activeSlot.date
              );
              const institutionalHolidayLabel = institutionalHolidayMap.get(activeSlot.date);
              const slotRestriction = checkLessonRegistrationRestriction(
                activeSlot.date,
                lecState.config,
                institutionalHolidayLabel,
                now
              );
              return (
                <LessonFormPanel
                  date={activeSlot.date}
                  day={activeSlot.day}
                  course={course}
                  subject={subject}
                  primaryBlockIndex={activeSlot.blockIndex}
                  consecutiveCandidateIndexes={consecutiveCandidates}
                  existingRecord={activeSlot.existing}
                  currentTeacher={currentTeacher}
                  titularTeacherName={subject.teacherName}
                  studentsInCourse={studentsInCourse}
                  approvedDocs={approvedDocs}
                  config={lecState.config}
                  courseWeeklyHomeworkCount={rowMetrics?.homeworkCount ?? 0}
                  courseWeeklyMaterialsCount={rowMetrics?.materialsCount ?? 0}
                  holidayLabel={holiday?.label ?? institutionalHolidayLabel}
                  restriction={slotRestriction}
                  onSave={(record) => {
                    const res = saveLessonRecord(record);
                    if (res.ok) {
                      setActiveSlot(null);
                      showToast(
                        record.status === 'registrada'
                          ? `Clase registrada: ${course.name} · ${subject.name} (${record.timeRange}).`
                          : 'Borrador guardado correctamente.'
                      );
                    }
                    return res;
                  }}
                  onClose={() => setActiveSlot(null)}
                />
              );
            })()}

            {/* Weekly Interactive Grid */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              {lecState.config.enforceDailyWindow !== false && (
                <div
                  className={`px-3.5 py-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                    todayRestriction.allowed
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {todayRestriction.allowed ? (
                      <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>
                      {todayRestriction.allowed
                        ? `Registro habilitado únicamente para hoy hasta las ${formatCutoffLabel(lecState.config.dailyCutoffTime)}.`
                        : todayRestriction.reason}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Horario de {viewTeacherProfile.fullName}
                  </h2>
                  {activeHoliday && (
                    <p className="text-xs text-violet-700 mt-0.5">
                      Calendario institucional: {activeHoliday.label} ({activeHoliday.date})
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300" />
                    Registrada
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded bg-amber-50 border border-amber-300" />
                    Pendiente
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded bg-violet-100 border border-violet-300" />
                    Visita áulica
                  </span>
                </div>
              </div>

              {teacherScheduleSlots.length === 0 ? (
                <div className="p-8 text-center rounded-lg bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-600 space-y-2">
                  <p>
                    Este docente aún no tiene bloques ubicados en el módulo <strong>Horarios</strong>.
                  </p>
                  {onNavigateSection && (
                    <button
                      type="button"
                      onClick={() => onNavigateSection('horarios')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                    >
                      Ir a Horarios
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-white">
                        <th className="py-2.5 px-3 text-left font-medium rounded-tl-lg w-32">
                          Bloque / Hora
                        </th>
                        {DAYS_OF_WEEK.map((d, i) => (
                          <th
                            key={d}
                            className={`py-2.5 px-3 text-left font-medium ${
                              i === DAYS_OF_WEEK.length - 1 ? 'rounded-tr-lg' : ''
                            }`}
                          >
                            <div>{d}</div>
                            <div className="text-[10px] font-normal text-slate-300 font-mono">
                              {dateForDay[d].slice(5)}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {SCHOOL_TIME_BLOCKS.map((block) => (
                        <tr key={block.index}>
                          <td className="py-2 px-3 align-top bg-slate-50 border-r border-slate-100">
                            <div className="text-xs font-semibold text-slate-900">
                              {block.label}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                              {block.start}–{block.end}
                            </div>
                            {block.subLabel && (
                              <div className="text-[10px] text-slate-400">
                                {block.subLabel}
                              </div>
                            )}
                          </td>
                          {DAYS_OF_WEEK.map((d) => {
                            const slot = teacherScheduleSlots.find(
                              (s) => s.day === d && s.blockIndex === block.index
                            );
                            if (!slot) {
                              return (
                                <td key={d} className="py-2 px-3 text-slate-300 border-r last:border-r-0 border-slate-100">
                                  —
                                </td>
                              );
                            }
                            const course = state.courses.find((c) => c.id === slot.courseId);
                            const subject = state.subjects.find((s) => s.id === slot.subjectId);
                            const cellDate = dateForDay[d];
                            const lesson = lecState.lessons.find(
                              (l) =>
                                l.date === cellDate &&
                                l.courseId === slot.courseId &&
                                l.blockIndexes.includes(block.index)
                            );
                            const visit = lecState.visits.find(
                              (v) =>
                                v.date === cellDate &&
                                v.courseId === slot.courseId &&
                                v.blockIndex === block.index
                            );
                            const cellRestriction = checkLessonRegistrationRestriction(
                              cellDate,
                              lecState.config,
                              institutionalHolidayMap.get(cellDate),
                              now
                            );
                            const cellStyle = visit
                              ? 'bg-violet-50 border-violet-200 hover:bg-violet-100 text-violet-950'
                              : lesson?.status === 'registrada'
                                ? 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100 text-emerald-950'
                                : cellRestriction.allowed
                                  ? 'bg-amber-50/70 border-amber-200 hover:bg-amber-100 text-slate-900'
                                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-500';

                            return (
                              <td key={d} className="p-1.5 border-r last:border-r-0 border-slate-100">
                                <button
                                  type="button"
                                  onClick={() => handleOpenCell(d, block.index)}
                                  title={
                                    cellRestriction.allowed
                                      ? 'Disponible para registrar hoy'
                                      : cellRestriction.reason
                                  }
                                  className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors min-h-[58px] relative ${cellStyle}`}
                                >
                                  <div className="font-semibold leading-tight truncate flex items-center justify-between gap-1">
                                    <span className="truncate">
                                      {course?.name ?? course?.shortName}
                                    </span>
                                    {!cellRestriction.allowed && lesson?.status !== 'registrada' && (
                                      <Lock className="w-3 h-3 shrink-0 text-slate-400" />
                                    )}
                                  </div>
                                  <div className="text-[11px] opacity-80 truncate">
                                    {subject?.name ?? subject?.shortCode}
                                    {slot.room ? ` · ${slot.room}` : ''}
                                    {lesson?.isReplacement ? ' · Reemp.' : ''}
                                  </div>
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Reemplazos */}
        {tab === 'reemplazo' && (
          <ReplacementFlowPanel
            courses={state.courses}
            subjects={state.subjects}
            teachers={state.teachers}
            schedule={state.schedule}
            lessons={lecState.lessons}
            currentTeacher={currentTeacher}
            config={lecState.config}
            institutionalHolidayMap={institutionalHolidayMap}
            now={now}
            onSaveReplacement={saveLessonRecord}
          />
        )}

        {/* TAB 3: Carga Académica por curso */}
        {tab === 'carga' && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Panel de Carga Académica por Curso
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Límite semanal configurado: <strong>{lecState.config.maxHomeworkPerCoursePerWeek}</strong>{' '}
                  deberes y <strong>{lecState.config.maxMaterialsPerCoursePerWeek}</strong> materiales por curso.
                </p>
              </div>
              <ClipboardCheck className="w-5 h-5 text-blue-700" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    <th className="py-2.5 px-3 font-medium rounded-tl-lg">Curso</th>
                    <th className="py-2.5 px-3 font-medium">Deberes</th>
                    <th className="py-2.5 px-3 font-medium">Disponibles</th>
                    <th className="py-2.5 px-3 font-medium">Materiales</th>
                    <th className="py-2.5 px-3 font-medium rounded-tr-lg">Aviso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {courseWorkloadRows.map((row) => (
                    <tr key={row.course.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {row.course.name}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{row.homeworkCount}</td>
                      <td className="py-2.5 px-3 tabular-nums">{row.available}</td>
                      <td className="py-2.5 px-3 tabular-nums">{row.materialsCount}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                            row.status === 'Límite'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : row.status === 'Revisar'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: Documentos y Planificación */}
        {tab === 'documentos' && (
          <DocumentsPanel
            documents={lecState.documents}
            courses={state.courses}
            subjects={state.subjects}
            currentTeacher={currentTeacher}
            activeRole={activeRole}
            config={lecState.config}
            onSaveDocument={saveDocument}
            onAddReview={addDocumentReview}
            onDeleteDocument={deleteDocument}
          />
        )}

        {/* TAB 5: Reportes y Visitas */}
        {tab === 'reportes' && (
          <ReportsPanel
            lessons={lecState.lessons}
            documents={lecState.documents}
            visits={lecState.visits}
            schedule={state.schedule}
            courses={state.courses}
            subjects={state.subjects}
            teachers={state.teachers}
            currentTeacher={currentTeacher}
            activeRole={activeRole}
            onSaveVisit={saveVisit}
            onDeleteVisit={deleteVisit}
          />
        )}

        {/* TAB 6: Señales RAT */}
        {tab === 'senales' && (
          <RatSignalsPanel
            lessons={lecState.lessons}
            students={state.students}
            courses={state.courses}
            subjects={state.subjects}
            activities={state.activities}
            grades={state.grades}
            activePeriodId={state.activePeriodId}
            passingScore={state.evaluationModel.passingScore}
            config={lecState.config}
            onActivateEarlyAlert={onActivateEarlyAlert}
          />
        )}

        {/* TAB 7: Configuración anual (solo directivos / coordinación / secretaría) */}
        {tab === 'config' && canConfig && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Matriz de Configuración Anual del Leccionario
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Máx. deberes/curso/semana
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={lecState.config.maxHomeworkPerCoursePerWeek}
                    onChange={(e) =>
                      updateConfig({
                        ...lecState.config,
                        maxHomeworkPerCoursePerWeek: Math.max(1, Number(e.target.value) || 4),
                      })
                    }
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Máx. materiales/curso/semana
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={lecState.config.maxMaterialsPerCoursePerWeek}
                    onChange={(e) =>
                      updateConfig({
                        ...lecState.config,
                        maxMaterialsPerCoursePerWeek: Math.max(1, Number(e.target.value) || 2),
                      })
                    }
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tamaño máx. archivo (MB)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={lecState.config.maxDocSizeMb}
                    onChange={(e) =>
                      updateConfig({
                        ...lecState.config,
                        maxDocSizeMb: Math.max(1, Number(e.target.value) || 60),
                      })
                    }
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Umbral ausencias RAT
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={lecState.config.ratAlertAbsenceThreshold}
                    onChange={(e) =>
                      updateConfig({
                        ...lecState.config,
                        ratAlertAbsenceThreshold: Math.max(1, Number(e.target.value) || 2),
                      })
                    }
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Formatos de archivo admitidos (separados por coma)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formatsInput}
                      onChange={(e) => setFormatsInput(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const list = formatsInput
                          .split(',')
                          .map((x) => x.trim().toUpperCase())
                          .filter(Boolean);
                        if (list.length > 0) {
                          updateConfig({ ...lecState.config, allowedDocFormats: list });
                          showToast('Formatos permitidos actualizados.');
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg"
                    >
                      Aplicar
                    </button>
                  </div>
                </div>
                <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <span className="text-xs text-slate-700">
                    Permitir agrupar bloques consecutivos de la misma asignatura
                  </span>
                  <input
                    type="checkbox"
                    checked={lecState.config.allowConsecutiveGrouping}
                    onChange={(e) =>
                      updateConfig({
                        ...lecState.config,
                        allowConsecutiveGrouping: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-blue-700"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <span className="text-xs text-slate-700">
                    Permitir registro únicamente en el día activo de clases y hasta la hora límite
                  </span>
                  <input
                    type="checkbox"
                    checked={lecState.config.enforceDailyWindow !== false}
                    onChange={(e) =>
                      updateConfig({
                        ...lecState.config,
                        enforceDailyWindow: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-blue-700"
                  />
                </label>
                <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <label
                      htmlFor="lec-cutoff-time"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Hora límite diaria de registro
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Predeterminado: 15:00 (3:00 p. m.)
                    </p>
                  </div>
                  <input
                    id="lec-cutoff-time"
                    type="time"
                    value={lecState.config.dailyCutoffTime || '15:00'}
                    onChange={(e) =>
                      updateConfig({
                        ...lecState.config,
                        dailyCutoffTime: e.target.value || '15:00',
                      })
                    }
                    className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Código de Convivencia editable catalog */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Catálogo Editable · Código de Convivencia
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCause}
                  onChange={(e) => setNewCause(e.target.value)}
                  placeholder="Agregar nueva causal institucional..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newCause.trim().length < 3) return;
                    updateConfig({
                      ...lecState.config,
                      convivenciaCauses: [...lecState.config.convivenciaCauses, newCause.trim()],
                    });
                    setNewCause('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-lg inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar</span>
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {lecState.config.convivenciaCauses.map((cause) => (
                  <div
                    key={cause}
                    className="py-2 flex items-center justify-between gap-2 text-xs text-slate-700"
                  >
                    <span>{cause}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({
                          ...lecState.config,
                          convivenciaCauses: lecState.config.convivenciaCauses.filter(
                            (c) => c !== cause
                          ),
                        })
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Holidays & suspensions */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Calendario Institucional · Feriados y Suspensiones
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="date"
                  value={newHolDate}
                  onChange={(e) => setNewHolDate(e.target.value)}
                  className="sm:col-span-3 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={newHolLabel}
                  onChange={(e) => setNewHolLabel(e.target.value)}
                  placeholder="Ej. Suspensión por jornada pedagógica"
                  className="sm:col-span-7 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newHolDate || !newHolLabel.trim()) return;
                    updateConfig({
                      ...lecState.config,
                      holidays: [
                        ...lecState.config.holidays,
                        {
                          id: `hol-${Date.now().toString(36)}`,
                          date: newHolDate,
                          label: newHolLabel.trim(),
                          kind: 'feriado',
                        },
                      ],
                    });
                    setNewHolDate('');
                    setNewHolLabel('');
                  }}
                  className="sm:col-span-2 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg"
                >
                  Agregar
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {lecState.config.holidays.map((h) => (
                  <div
                    key={h.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs text-slate-700"
                  >
                    <span>
                      <span className="font-mono text-slate-500 mr-2">{h.date}</span>
                      {h.label}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({
                          ...lecState.config,
                          holidays: lecState.config.holidays.filter((x) => x.id !== h.id),
                        })
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
