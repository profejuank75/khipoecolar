import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Bell,
  MessageSquare,
  BookOpen,
  GraduationCap,
  ClipboardList,
  UserCheck,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Award,
  Scale,
  ShieldAlert,
  PlayCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  TeacherProfile,
  USER_ROLE_LABELS,
  isManagementRole,
} from '../types/education';
import { CourseSvgCover } from './CourseSvgCover';
import { Avatar } from './Avatar';
import { MinEducNormativaModal } from './MinEducNormativaModal';
import { InstitutionalCalendarModal } from './InstitutionalCalendarModal';
import {
  CATEGORY_STYLES,
  InstitutionalEvent,
  SCHEDULE_CATEGORIES,
  ScheduleCategory,
  formatDateISO,
  formatMonthYearLabel,
  loadInstitutionalEvents,
  saveInstitutionalEvents,
  subscribeInstitutionalEvents,
} from '../data/institutionalSchedule';
import {
  InstitutionalNotice,
  loadInstitutionalNotices,
  subscribeInstitutionalNotices,
} from '../data/institutionalNotices';

const NOTIFICATION_TTL_MS = 48 * 60 * 60 * 1000;

function parseNotificationTimestamp(raw?: string): { ms: number; hasTime: boolean } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return {
      ms: new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0).getTime(),
      hasTime: false,
    };
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  return { ms: parsed, hasTime: trimmed.includes('T') || /\d{2}:\d{2}/.test(trimmed) };
}

function formatNotificationDateLabel(ms: number, hasTime: boolean): string {
  const d = new Date(ms);
  const datePart = d.toLocaleDateString('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  if (!hasTime) return datePart;
  const timePart = d.toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

interface TeacherCoursesViewProps {
  teacher: TeacherProfile;
  onOpenCourseActivities: (courseId: string, subjectId: string) => void;
  onOpenCourseGrades: (courseId: string, subjectId: string) => void;
  onOpenCourseAttendance: (courseId: string) => void;
  onSwitchToCoordinator: () => void;
  onNavigateSection?: (section: string) => void;
}

const HONORIFIC_PREFIXES = new Set([
  'lic.',
  'lic',
  'ing.',
  'ing',
  'msc.',
  'msc',
  'dr.',
  'dr',
  'dra.',
  'dra',
  'prof.',
  'prof',
  'tlgo.',
  'tlgo',
  'abg.',
  'abg',
  'arq.',
  'arq',
  'psic.',
  'psic',
]);

function getTeacherShortLabel(fullName: string): string {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  const meaningful = tokens.filter((t) => !HONORIFIC_PREFIXES.has(t.toLowerCase()));
  if (meaningful.length >= 2) return `${meaningful[0]} ${meaningful[1]}`;
  return meaningful[0] ?? tokens[0] ?? 'Docente';
}

export const TeacherCoursesView: React.FC<TeacherCoursesViewProps> = ({
  teacher,
  onOpenCourseActivities,
  onOpenCourseGrades,
  onOpenCourseAttendance,
  onSwitchToCoordinator,
  onNavigateSection,
}) => {
  const { state } = useSchool();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCourseFilter, setActiveCourseFilter] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState('2026 - 2027');
  const [selectedSchool, setSelectedSchool] = useState(
    state.institutionName || 'Unidad Educativa Andes College'
  );
  const [currentMonthDate, setCurrentMonthDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [institutionalEvents, setInstitutionalEvents] = useState<InstitutionalEvent[]>(() =>
    loadInstitutionalEvents()
  );
  const [institutionalNotices, setInstitutionalNotices] = useState<InstitutionalNotice[]>(() =>
    loadInstitutionalNotices()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [showNormativaModal, setShowNormativaModal] = useState(false);
  const [openHeaderPanel, setOpenHeaderPanel] = useState<'notifications' | 'pending_work' | null>(null);
  const headerPopoverRef = useRef<HTMLDivElement | null>(null);
  const seenStorageKey = `khipu_seen_notifs_${teacher.id}`;
  const [seenNotifIds, setSeenNotifIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`khipu_seen_notifs_${teacher.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(seenStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setSeenNotifIds(Array.isArray(parsed) ? parsed : []);
      } else {
        setSeenNotifIds([]);
      }
    } catch {
      setSeenNotifIds([]);
    }
    setActiveCourseFilter('all');
    setOpenHeaderPanel(null);
  }, [seenStorageKey]);

  useEffect(() => {
    const unsubEvents = subscribeInstitutionalEvents((updated) => {
      setInstitutionalEvents(updated);
    });
    const unsubNotices = subscribeInstitutionalNotices((updated) => {
      setInstitutionalNotices(updated);
    });
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => {
      unsubEvents();
      unsubNotices();
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!openHeaderPanel) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (headerPopoverRef.current && !headerPopoverRef.current.contains(e.target as Node)) {
        setOpenHeaderPanel(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenHeaderPanel(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openHeaderPanel]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, InstitutionalEvent[]>();
    for (const ev of institutionalEvents) {
      const list = map.get(ev.date);
      if (list) list.push(ev);
      else map.set(ev.date, [ev]);
    }
    return map;
  }, [institutionalEvents]);

  const calendarGridData = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const firstDayJs = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
    const leadingEmpty = (firstDayJs + 6) % 7; // Convert to Monday=0..Sunday=6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const now = new Date();
    const todayIso = formatDateISO(now.getFullYear(), now.getMonth(), now.getDate());
    return { year, month, leadingEmpty, daysInMonth, todayIso };
  }, [currentMonthDate]);

  const handleAddInstitutionalEvent = (
    date: string,
    category: ScheduleCategory,
    title: string,
    createdBy: string
  ) => {
    const newEvent: InstitutionalEvent = {
      id: `crono-custom-${Date.now()}`,
      date,
      category,
      title,
      isCustom: true,
      createdBy,
    };
    const next = [...institutionalEvents, newEvent];
    setInstitutionalEvents(next);
    saveInstitutionalEvents(next);
  };

  const handleDeleteInstitutionalEvent = (eventId: string) => {
    const next = institutionalEvents.filter((ev) => ev.id !== eventId);
    setInstitutionalEvents(next);
    saveInstitutionalEvents(next);
  };

  const tutorCourse = teacher.tutorCourseId
    ? state.courses.find((c) => c.id === teacher.tutorCourseId)
    : undefined;

  const teacherSubjects = useMemo(
    () => state.subjects.filter((s) => s.teacherId === teacher.id),
    [state.subjects, teacher.id]
  );
  const teacherSubjectIds = useMemo(
    () => new Set(teacherSubjects.map((s) => s.id)),
    [teacherSubjects]
  );
  const teacherCourseIds = useMemo(
    () => new Set(teacherSubjects.map((s) => s.courseId)),
    [teacherSubjects]
  );
  const teacherAlertCount = (state.earlyAlerts ?? []).filter((a) =>
    teacherSubjectIds.has(a.subjectId)
  ).length;
  const activePeriodShort =
    state.periods.find((p) => p.id === state.activePeriodId)?.shortName ?? 'Trimestre';

  // Build dynamic filter options solely from this teacher's assigned workload
  const teacherCourseEntries = useMemo(
    () =>
      teacherSubjects
        .map((sub) => {
          const course = state.courses.find((c) => c.id === sub.courseId);
          return course ? { subject: sub, course } : null;
        })
        .filter((item): item is { subject: (typeof teacherSubjects)[number]; course: (typeof state.courses)[number] } =>
          Boolean(item)
        )
        .sort((a, b) => a.course.order - b.course.order),
    [teacherSubjects, state.courses]
  );

  const dynamicFilterTabs = useMemo(() => {
    const distinctSubjects = Array.from(
      new Set(teacherCourseEntries.map((item) => item.subject.name))
    );
    const schoolItems = teacherCourseEntries.filter(
      (item) => item.course.stage === 'egb_inicial_media'
    );
    const collegeItems = teacherCourseEntries.filter(
      (item) => item.course.stage === 'egb_superior_bgu'
    );

    if (distinctSubjects.length > 1) {
      return distinctSubjects.map((subName) => ({
        key: `subj:${subName}`,
        label: `${subName} (${teacherCourseEntries.filter((i) => i.subject.name === subName).length})`,
      }));
    }

    if (schoolItems.length > 0 && collegeItems.length > 0) {
      const baseName = distinctSubjects[0] ?? 'Básica';
      return [
        { key: 'stage:egb_inicial_media', label: `${baseName} (1.º–7.º)` },
        { key: 'stage:egb_superior_bgu', label: `${baseName} (8.º–3.º)` },
      ];
    }

    return [];
  }, [teacherCourseEntries]);

  // Get assigned subjects matching current search & dynamic filter
  const assignedItems = teacherCourseEntries
    .filter(({ subject, course }) => {
      if (activeCourseFilter === 'all') return true;
      if (activeCourseFilter.startsWith('subj:')) {
        return subject.name === activeCourseFilter.slice(5);
      }
      if (activeCourseFilter.startsWith('stage:')) {
        return course.stage === activeCourseFilter.slice(6);
      }
      return true;
    })
    .filter(({ subject, course }) => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        subject.name.toLowerCase().includes(q) ||
        course.name.toLowerCase().includes(q) ||
        course.level.toLowerCase().includes(q)
      );
    });

  // Real notifications for the Bell button:
  // Every alert expires strictly 48 hours after it is generated and is sorted newest-to-oldest.
  const institutionalNotifications = useMemo(() => {
    const todayIso = calendarGridData.todayIso;
    const isActiveWithin48Hours = (ms: number | null | undefined): ms is number => {
      if (ms === null || ms === undefined || Number.isNaN(ms)) return false;
      const ageMs = nowMs - ms;
      return ageMs >= -5 * 60 * 1000 && ageMs <= NOTIFICATION_TTL_MS;
    };

    const items: Array<{
      id: string;
      kind: 'cronograma' | 'justificacion' | 'rat' | 'evento' | 'aviso';
      title: string;
      detail: string;
      dateLabel: string;
      timestampMs: number;
      actionLabel: string;
      onAction: () => void;
    }> = [];

    // 1. Pending parent attendance justifications in teacher's courses / tutor course
    state.attendance
      .filter(
        (a) =>
          a.justificationRequest &&
          a.justificationStatus === 'pendiente' &&
          (teacherCourseIds.has(a.courseId) || teacher.tutorCourseId === a.courseId)
      )
      .forEach((a) => {
        const parsed =
          parseNotificationTimestamp(a.updatedAt) ?? parseNotificationTimestamp(a.date);
        if (!parsed || !isActiveWithin48Hours(parsed.ms)) return;
        const st = state.students.find((s) => s.id === a.studentId);
        const crs = state.courses.find((c) => c.id === a.courseId);
        items.push({
          id: `just-${a.id}`,
          kind: 'justificacion',
          title: `Justificación pendiente · ${st?.fullName ?? 'Estudiante'}`,
          detail: `${crs?.shortName ?? ''} · "${a.justificationRequest}"`,
          dateLabel: formatNotificationDateLabel(parsed.ms, parsed.hasTime),
          timestampMs: parsed.ms,
          actionLabel: 'Revisar',
          onAction: () => {
            setOpenHeaderPanel(null);
            onOpenCourseAttendance(a.courseId);
          },
        });
      });

    // 2. Active RAT cases in teacher's subjects needing guardian notice or reinforcement
    (state.earlyAlerts ?? [])
      .filter(
        (al) =>
          (teacherSubjectIds.has(al.subjectId) || teacher.tutorCourseId === al.courseId) &&
          (!al.notifGuardian || al.finalScore === null)
      )
      .forEach((al) => {
        const parsed =
          parseNotificationTimestamp(al.reportEmittedAt) ??
          parseNotificationTimestamp(al.updatedAt) ??
          parseNotificationTimestamp(al.startDate);
        if (!parsed || !isActiveWithin48Hours(parsed.ms)) return;
        const st = state.students.find((s) => s.id === al.studentId);
        const subj = state.subjects.find((s) => s.id === al.subjectId);
        items.push({
          id: `rat-${al.id}-${al.notifGuardian ? 'g' : 'p'}`,
          kind: 'rat',
          title: `${al.alertNumber} · ${st?.fullName ?? 'Estudiante'}`,
          detail: `${subj?.name ?? 'Asignatura'} · Nota ${al.initialScore.toFixed(2)} (${
            !al.notifGuardian ? 'Pendiente notificar PPFF' : 'Refuerzo en curso'
          })`,
          dateLabel: formatNotificationDateLabel(parsed.ms, parsed.hasTime),
          timestampMs: parsed.ms,
          actionLabel: 'Abrir RAT',
          onAction: () => {
            setOpenHeaderPanel(null);
            onNavigateSection?.('alertas');
          },
        });
      });

    // 3. Institutional calendar milestones active for today/past 48h (expire 48h after their start date)
    institutionalEvents.forEach((ev) => {
      const parsed = parseNotificationTimestamp(ev.date);
      if (!parsed || !isActiveWithin48Hours(parsed.ms)) return;
      items.push({
        id: `cal-${ev.id}`,
        kind: 'cronograma',
        title: `${ev.category}: ${ev.title}`,
        detail:
          ev.date === todayIso
            ? 'Hito institucional programado para hoy'
            : 'Hito reciente del cronograma institucional',
        dateLabel: formatNotificationDateLabel(parsed.ms, false),
        timestampMs: parsed.ms,
        actionLabel: 'Ver fecha',
        onAction: () => {
          setOpenHeaderPanel(null);
          setSelectedCalendarDate(ev.date);
        },
      });
    });

    // 4. Institutional Secretaría notices generated within the last 48h
    institutionalNotices.forEach((notice) => {
      const parsed =
        parseNotificationTimestamp(notice.createdAt) ?? parseNotificationTimestamp(notice.date);
      if (!parsed || !isActiveWithin48Hours(parsed.ms)) return;
      items.push({
        id: `notice-${notice.id}`,
        kind: 'aviso',
        title: `${notice.priority === 'urgente' ? 'Aviso urgente: ' : ''}${notice.title}`,
        detail: `${notice.authorRole || notice.authorName} · ${notice.body}`,
        dateLabel: formatNotificationDateLabel(parsed.ms, parsed.hasTime),
        timestampMs: parsed.ms,
        actionLabel: 'Ver fecha',
        onAction: () => {
          setOpenHeaderPanel(null);
          setSelectedCalendarDate(notice.date || todayIso);
        },
      });
    });

    // 5. Recent institutional/cloud sync events matching teacher courses or general announcements
    state.realtimeEvents.forEach((rt) => {
      const relevant =
        !rt.courseId ||
        rt.courseId === 'all' ||
        teacherCourseIds.has(rt.courseId) ||
        teacher.tutorCourseId === rt.courseId;
      if (!relevant) return;
      const parsed = parseNotificationTimestamp(rt.timestamp);
      if (!parsed || !isActiveWithin48Hours(parsed.ms)) return;
      const crs = state.courses.find((c) => c.id === rt.courseId);
      items.push({
        id: `rt-${rt.id}`,
        kind: 'evento',
        title: rt.title,
        detail: `${crs?.shortName ?? 'Institucional'} · ${rt.detail}`,
        dateLabel: formatNotificationDateLabel(parsed.ms, parsed.hasTime),
        timestampMs: parsed.ms,
        actionLabel: 'Ir',
        onAction: () => {
          setOpenHeaderPanel(null);
          onNavigateSection?.(
            rt.category === 'asistencia' || rt.category === 'justificacion'
              ? 'asistencia'
              : rt.category === 'nota'
                ? 'notas'
                : rt.category === 'alerta'
                  ? 'alertas'
                  : rt.category === 'horario'
                    ? 'horarios'
                    : 'actividades'
          );
        },
      });
    });

    return items.sort((a, b) => b.timestampMs - a.timestampMs);
  }, [
    calendarGridData.todayIso,
    nowMs,
    state.attendance,
    state.students,
    state.courses,
    state.earlyAlerts,
    state.subjects,
    state.realtimeEvents,
    institutionalEvents,
    institutionalNotices,
    teacherCourseIds,
    teacherSubjectIds,
    teacher.tutorCourseId,
    onOpenCourseAttendance,
    onNavigateSection,
  ]);

  const unreadNotificationsCount = institutionalNotifications.filter(
    (n) => !seenNotifIds.includes(n.id)
  ).length;

  const markNotificationsAsRead = () => {
    const allIds = Array.from(
      new Set([...seenNotifIds, ...institutionalNotifications.map((n) => n.id)])
    ).slice(-120);
    setSeenNotifIds(allIds);
    try {
      localStorage.setItem(seenStorageKey, JSON.stringify(allIds));
    } catch {
      // ignore storage errors
    }
  };

  // Real pending grading alerts (ungraded activities & student app deliveries) for MessageSquare button
  const pendingWorkAlerts = useMemo(() => {
    const todayIso = calendarGridData.todayIso;
    return state.activities
      .filter(
        (act) =>
          act.periodId === state.activePeriodId &&
          teacherSubjectIds.has(act.subjectId)
      )
      .map((act) => {
        const course = state.courses.find((c) => c.id === act.courseId);
        const subject = state.subjects.find((s) => s.id === act.subjectId);
        const courseStudents = state.students.filter((s) => s.courseId === act.courseId);
        const totalStudents = courseStudents.length;
        if (totalStudents === 0) return null;

        let gradedCount = 0;
        let submittedUngradedCount = 0;
        for (const st of courseStudents) {
          const grade = state.grades.find(
            (g) => g.activityId === act.id && g.studentId === st.id
          );
          const hasScore = grade?.score !== null && grade?.score !== undefined;
          if (hasScore) {
            gradedCount += 1;
          } else if (grade?.submittedByStudent) {
            submittedUngradedCount += 1;
          }
        }
        const missingCount = totalStudents - gradedCount;
        if (missingCount <= 0) return null;

        return {
          activityId: act.id,
          courseId: act.courseId,
          subjectId: act.subjectId,
          title: act.title,
          courseName: course?.shortName ?? course?.name ?? 'Curso',
          subjectName: subject?.name ?? 'Asignatura',
          dueDate: act.dueDate,
          missingCount,
          totalStudents,
          submittedUngradedCount,
          isOverdue: act.dueDate < todayIso,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => {
        if (b.submittedUngradedCount !== a.submittedUngradedCount) {
          return b.submittedUngradedCount - a.submittedUngradedCount;
        }
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [
    calendarGridData.todayIso,
    state.activities,
    state.activePeriodId,
    state.courses,
    state.subjects,
    state.students,
    state.grades,
    teacherSubjectIds,
  ]);

  const totalWeeklyHours = state.subjects
    .filter((s) => s.teacherId === teacher.id)
    .reduce((acc, s) => acc + s.weeklyHours, 0);

  // Upcoming events from teacher's own activities in the active period
  const upcomingActivities = state.activities
    .filter(
      (act) =>
        act.periodId === state.activePeriodId &&
        teacherSubjectIds.has(act.subjectId)
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5)
    .map((act) => {
      const course = state.courses.find((c) => c.id === act.courseId);
      return {
        id: act.id,
        title: act.title,
        courseName: course?.name ?? 'Curso',
        dueDate: act.dueDate,
        type: act.type,
      };
    });

  // Schedule grid hours (40-min blocks matching reference image)
  const timeSlots = [
    { start: '08:00', end: '08:40', blockIndex: 0 },
    { start: '08:40', end: '09:20', blockIndex: 1 },
    { start: '09:20', end: '10:00', blockIndex: 2 },
    { start: '10:00', end: '10:40', blockIndex: 3, recess: 'RECESO ESCUELA (1.º a 7.º EGB)' },
    { start: '10:40', end: '11:20', blockIndex: 4, recess: 'RECESO COLEGIO (8.º EGB a 3.º BGU)' },
    { start: '11:20', end: '12:00', blockIndex: 5 },
    { start: '12:00', end: '12:40', blockIndex: 6 },
    { start: '12:40', end: '13:20', blockIndex: 7 },
    { start: '13:20', end: '14:00', blockIndex: 8 },
  ];

  const daysOfWeek = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

  // Dynamic lookup from state.schedule so coordinator edits update instantly
  const getScheduleCell = (day: string, blockIndex: number, start: string) => {
    const slot = state.schedule.find(
      (s) => s.day === day && s.blockIndex === blockIndex && teacherSubjectIds.has(s.subjectId)
    );
    if (slot) {
      const course = state.courses.find((c) => c.id === slot.courseId);
      const subject = state.subjects.find((s) => s.id === slot.subjectId);
      if (course && subject) {
        return {
          label: `${course.shortName}\n${subject.name.toUpperCase()}`,
          courseId: course.id,
          subjectId: subject.id,
          highlight: true,
        };
      }
    }

    if (start === '10:00') return { label: 'RECESO ESCUELA (1.º a 7.º EGB)', recess: true };
    if (start === '10:40') return { label: 'RECESO COLEGIO (8.º EGB a 3.º BGU)', recess: true };
    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Sidebar (Matching reference layout) */}
      <aside className="lg:col-span-3 space-y-5">
        {/* Teacher Profile Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col items-center text-center space-y-3">
            <Avatar name={teacher.fullName} src={teacher.avatarUrl} size="lg" />
            <div className="space-y-1">
              <h2 className="text-base font-display font-bold text-slate-900">
                {teacher.fullName}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {teacher.title}
              </p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-medium tabular-nums mt-1">
                <span>Cédula: {teacher.cedula}</span>
              </div>
              <div className="flex flex-wrap justify-center gap-1 pt-1.5">
                {teacher.roles.map((r) => (
                  <span
                    key={r}
                    className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                  >
                    {USER_ROLE_LABELS[r]}
                  </span>
                ))}
              </div>
              {tutorCourse && (
                <p className="text-[11px] font-medium text-indigo-700 pt-1">
                  Tutor de: {tutorCourse.name}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100 text-xs">
            <div className="space-y-1">
              <label className="text-slate-500 font-medium">Año Lectivo</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="2026 - 2027">2026 - 2027</option>
                <option value="2025 - 2026">2025 - 2026</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-500 font-medium">Institución</label>
              <select
                value={selectedSchool}
                onChange={(e) => setSelectedSchool(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 truncate"
              >
                <option value={state.institutionName || 'Unidad Educativa Andes College'}>
                  {state.institutionName || 'Unidad Educativa Andes College'}
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Navigation Sidebar Links */}
        <nav className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-sm space-y-1">
          <button
            type="button"
            onClick={() => onNavigateSection?.('mis_cursos')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-700 shadow-sm transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>Mis Cursos</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('actividades')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <ClipboardList className="w-4 h-4 text-slate-400" />
            <span>Tareas y Actividades</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('notas')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <GraduationCap className="w-4 h-4 text-slate-400" />
            <span>Libro de Notas (70%/30%)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('asistencia')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <UserCheck className="w-4 h-4 text-slate-400" />
            <span>Control de Asistencia</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('horarios')}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <CalendarIcon className="w-4 h-4 text-slate-400" />
            <span>Horarios de Clases</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('alertas')}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium text-red-700 bg-red-50/70 hover:bg-red-100/80 transition-colors whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-3">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
              <span>Alertas Tempranas (RAT)</span>
            </span>
            {teacherAlertCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold tabular-nums bg-white border border-red-200 rounded-md text-red-700">
                {teacherAlertCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection?.('tutoriales')}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50/80 hover:bg-blue-100 transition-colors whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-3">
              <PlayCircle className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Tutoriales</span>
            </span>
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white border border-blue-200 rounded-md text-blue-700">
              VIDEO RAT
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowNormativaModal(true)}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors mt-2"
          >
            <Scale className="w-4 h-4 text-purple-600" />
            <span>Normativa 2026 & Guías</span>
          </button>
          {teacher.roles.some(isManagementRole) && (
            <button
              type="button"
              onClick={onSwitchToCoordinator}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors mt-1"
            >
              <Award className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">
                Panel Gestión ({totalWeeklyHours}h)
              </span>
            </button>
          )}
        </nav>
      </aside>

      {/* Center Column: Search, Course Cards & Weekly Schedule */}
      <section className="lg:col-span-6 space-y-6">
        {/* Top Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar entre tus cursos y asignaturas..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setActiveCourseFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeCourseFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({teacherSubjects.length})
            </button>
            {dynamicFilterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveCourseFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  activeCourseFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Course Cards Grid matching reference */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-900">
              Cursos Asignados ({assignedItems.length})
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              Carga total: {totalWeeklyHours} horas semanales
            </span>
          </div>

          {assignedItems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              {teacherSubjects.length === 0 ? (
                <>
                  <p className="text-sm font-semibold text-slate-900">
                    Aún no tienes cursos ni materias asignadas en tu Carga Horaria
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Cuando Coordinación Académica o Secretaría te asigne tus cursos y asignaturas,
                    aparecerán aquí automáticamente para gestionar tareas, notas y asistencia.
                  </p>
                  {teacher.roles.some(isManagementRole) && (
                    <button
                      type="button"
                      onClick={onSwitchToCoordinator}
                      className="mt-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
                    >
                      Ir a Carga Horaria
                    </button>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-slate-900">
                    No se encontraron cursos con ese filtro
                  </p>
                  <p className="text-xs text-slate-500">
                    Limpia la búsqueda o selecciona &ldquo;Todos&rdquo; para ver tus cursos asignados.
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignedItems.map(({ subject, course }) => {
                const studentCount = state.students.filter(
                  (st) => st.courseId === course.id
                ).length;

                return (
                  <article
                    key={subject.id}
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-slate-300 transition-all shadow-sm"
                  >
                    <CourseSvgCover
                      illustrationType={subject.illustrationType}
                      courseOrder={course.order}
                      subjectTitle={subject.name}
                      courseLabel={course.name}
                    />

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span>{studentCount} alumnos</span>
                        <span className="font-semibold text-blue-700">{subject.weeklyHours} h/sem</span>
                      </div>

                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenCourseActivities(course.id, subject.id)}
                          className="w-full py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors whitespace-nowrap"
                        >
                          Ver clases y tareas
                        </button>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenCourseGrades(course.id, subject.id)}
                            className="py-1.5 px-2 text-[11px] font-semibold text-blue-700 bg-blue-50/60 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap text-center"
                          >
                            Libro Notas
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCourseAttendance(course.id)}
                            className="py-1.5 px-2 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap text-center"
                          >
                            Asistencia
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Weekly Course Schedule matching exact monochrome table reference */}
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-700" />
                <span>Horario Docente (Dinámico según cambios del Coordinador)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Clic en cualquier hora de clase para abrir el curso y gestionar actividades o notas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateSection?.('horarios')}
                className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Llenar mi horario</span>
              </button>
              <span className="text-xs font-medium px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full">
                Periodo Lectivo 2026-2027
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="p-2.5 font-semibold border border-slate-700 text-center w-28">Hora</th>
                  {daysOfWeek.map((day) => (
                    <th key={day} className="p-2.5 font-semibold border border-slate-700 text-center">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {timeSlots.map((slot) => (
                  <tr key={slot.start}>
                    <td className="p-2.5 font-mono text-center font-medium text-slate-700 bg-slate-100 border border-slate-300">
                      {slot.start} - {slot.end}
                    </td>
                    {daysOfWeek.map((day) => {
                      const cell = getScheduleCell(day, slot.blockIndex, slot.start);
                      if (cell?.recess) {
                        return (
                          <td
                            key={day}
                            className="p-2 text-center text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-300 italic"
                          >
                            {cell.label}
                          </td>
                        );
                      }

                      return (
                        <td key={day} className="p-1.5 text-center border border-slate-300">
                          {cell ? (
                            <div
                              onClick={() => {
                                if (cell.courseId && cell.subjectId) {
                                  onOpenCourseActivities(cell.courseId, cell.subjectId);
                                }
                              }}
                              className="p-2 rounded-lg text-[11px] font-medium cursor-pointer transition-colors shadow-2xs whitespace-pre-line text-center bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 font-semibold"
                              title="Hacer clic para abrir curso"
                            >
                              {cell.label}
                            </div>
                          ) : (
                            <span className="text-slate-300 font-mono">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Right Column: Top Bar Icons, Mini Calendar & Upcoming Events */}
      <aside className="lg:col-span-3 space-y-6">
        {/* Top Header Icons (Bell & Pending Ungraded Alerts) */}
        <div
          ref={headerPopoverRef}
          className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm flex items-center justify-between relative"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next =
                  openHeaderPanel === 'notifications' ? null : 'notifications';
                setOpenHeaderPanel(next);
                if (next === 'notifications' && unreadNotificationsCount > 0) {
                  markNotificationsAsRead();
                }
              }}
              aria-expanded={openHeaderPanel === 'notifications'}
              title={
                unreadNotificationsCount > 0
                  ? `${unreadNotificationsCount} notificación(es) institucional(es) nueva(s)`
                  : 'Notificaciones institucionales'
              }
              className={`p-2 rounded-xl relative transition-colors ${
                openHeaderPanel === 'notifications'
                  ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                  : unreadNotificationsCount > 0
                    ? 'bg-red-50/70 hover:bg-red-100/80 text-red-700'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-mono font-bold flex items-center justify-center leading-none">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenHeaderPanel((curr) =>
                  curr === 'pending_work' ? null : 'pending_work'
                )
              }
              aria-expanded={openHeaderPanel === 'pending_work'}
              title={
                pendingWorkAlerts.length > 0
                  ? `${pendingWorkAlerts.length} actividad(es) pendiente(s) de calificar`
                  : 'Trabajos por calificar'
              }
              className={`p-2 rounded-xl relative transition-colors ${
                openHeaderPanel === 'pending_work'
                  ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                  : pendingWorkAlerts.length > 0
                    ? 'bg-blue-50/70 hover:bg-blue-100/80 text-blue-700'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              {pendingWorkAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-700 text-white text-[10px] font-mono font-bold flex items-center justify-center leading-none">
                  {pendingWorkAlerts.length > 9 ? '9+' : pendingWorkAlerts.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <Avatar name={teacher.fullName} src={teacher.avatarUrl} size="sm" />
            <span
              className="text-xs font-semibold text-slate-900 truncate max-w-[130px]"
              title={teacher.fullName}
            >
              {getTeacherShortLabel(teacher.fullName)}
            </span>
          </div>

          {/* Interactive Notifications Popover */}
          {openHeaderPanel === 'notifications' && (
            <div className="absolute top-full right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-xl z-30 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Notificaciones Institucionales
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    De la más actual a la anterior · Caducan a las 48 h
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenHeaderPanel(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
                  aria-label="Cerrar notificaciones"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {institutionalNotifications.length === 0 ? (
                  <div className="p-6 text-center space-y-1">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                    <p className="text-xs font-medium text-slate-800">
                      Sin notificaciones pendientes
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Cuando haya comunicados del cronograma, justificaciones o alertas RAT aparecerán aquí.
                    </p>
                  </div>
                ) : (
                  institutionalNotifications.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 hover:bg-slate-50/80 transition-colors flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-slate-900 leading-snug">
                          {item.title}
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2">
                          {item.detail}
                        </p>
                        <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                          {item.dateLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={item.onAction}
                        className="px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0"
                      >
                        {item.actionLabel}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Interactive Pending Grading & Deliveries Popover */}
          {openHeaderPanel === 'pending_work' && (
            <div className="absolute top-full right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-xl z-30 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Alertas de Trabajos por Calificar
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {activePeriodShort} · Actividades y entregas pendientes de nota
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenHeaderPanel(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
                  aria-label="Cerrar alertas de trabajos"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {pendingWorkAlerts.length === 0 ? (
                  <div className="p-6 text-center space-y-1">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                    <p className="text-xs font-medium text-slate-800">
                      Todo calificado al día
                    </p>
                    <p className="text-[11px] text-slate-500">
                      No tienes tareas, lecciones ni entregas pendientes de calificación en {activePeriodShort}.
                    </p>
                  </div>
                ) : (
                  pendingWorkAlerts.map((item) => (
                    <div
                      key={item.activityId}
                      className="p-3.5 hover:bg-slate-50/80 transition-colors flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {item.courseName} · {item.subjectName}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono font-semibold tabular-nums ${
                              item.isOverdue
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {item.missingCount}/{item.totalStudents} sin calificar
                          </span>
                          {item.submittedUngradedCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold tabular-nums">
                              {item.submittedUngradedCount} entregada(s) en App
                            </span>
                          )}
                          <span className="font-mono text-slate-400 tabular-nums">
                            {item.dueDate}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenHeaderPanel(null);
                          onOpenCourseGrades(item.courseId, item.subjectId);
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
                      >
                        Calificar
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Interactive Calendar Widget */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-display font-bold text-slate-900">
                {formatMonthYearLabel(currentMonthDate)}
              </h4>
              <p className="text-[10px] font-medium text-slate-500">
                Cronograma Institucional
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setCurrentMonthDate(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrentMonthDate(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
              <span key={d} className="font-semibold text-slate-400 py-1 text-[11px]">
                {d}
              </span>
            ))}
            {Array.from({ length: calendarGridData.leadingEmpty }, (_, i) => (
              <span key={`empty-${i}`} className="py-1.5" />
            ))}
            {Array.from({ length: calendarGridData.daysInMonth }, (_, i) => {
              const dayNum = i + 1;
              const isoDate = formatDateISO(
                calendarGridData.year,
                calendarGridData.month,
                dayNum
              );
              const dayEvents = eventsByDate.get(isoDate) ?? [];
              const hasEvent = dayEvents.length > 0;
              const isToday = isoDate === calendarGridData.todayIso;
              const primaryCategory = hasEvent
                ? dayEvents.reduce((best, curr) =>
                    CATEGORY_STYLES[curr.category].priority >
                    CATEGORY_STYLES[best.category].priority
                      ? curr
                      : best
                  ).category
                : null;
              const uniqueCategories = Array.from(
                new Set(dayEvents.map((ev) => ev.category))
              ).slice(0, 3);
              const tooltipText = hasEvent
                ? dayEvents.map((ev) => `• ${ev.category}: ${ev.title}`).join('\n')
                : 'Sin hitos programados (clic para añadir si eres autoridad)';

              return (
                <button
                  key={isoDate}
                  type="button"
                  onClick={() => setSelectedCalendarDate(isoDate)}
                  title={tooltipText}
                  className={`py-1.5 rounded-lg text-xs font-medium relative transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    isToday
                      ? 'bg-blue-700 text-white font-bold shadow-xs'
                      : primaryCategory
                      ? `${CATEGORY_STYLES[primaryCategory].dayBg} ${CATEGORY_STYLES[primaryCategory].dayText} font-semibold ring-1 ring-inset ${CATEGORY_STYLES[primaryCategory].dayRing}`
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{dayNum}</span>
                  {hasEvent && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5">
                      {uniqueCategories.map((cat) => (
                        <span
                          key={cat}
                          className={`w-1 h-1 rounded-full ${
                            isToday ? 'bg-white' : CATEGORY_STYLES[cat].dot
                          }`}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {SCHEDULE_CATEGORIES.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${CATEGORY_STYLES[cat].dot}`}
                  />
                  {cat}
                </span>
              ))}
            </div>
            <p className="text-[10px] text-slate-500">
              Clic en cualquier fecha para ver el resumen o gestionar hitos.
            </p>
          </div>
        </div>

        {/* Upcoming Events / Próximos Eventos */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-display font-bold text-slate-900">
              Próximos Eventos
            </h4>
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
              {activePeriodShort}
            </span>
          </div>

          <div className="space-y-3">
            {upcomingActivities.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">
                No hay eventos programados.
              </p>
            ) : (
              upcomingActivities.map((ev, idx) => {
                const colors = [
                  'border-l-blue-500 bg-blue-50/40 text-blue-900',
                  'border-l-amber-500 bg-amber-50/40 text-amber-900',
                  'border-l-emerald-500 bg-emerald-50/40 text-emerald-900',
                  'border-l-purple-500 bg-purple-50/40 text-purple-900',
                ];
                return (
                  <div
                    key={ev.id}
                    className={`p-3 rounded-xl border-l-4 border border-slate-200/80 space-y-1 ${colors[idx % colors.length]}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold truncate">{ev.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 bg-white/80 rounded">
                        {ev.type}
                      </span>
                    </div>
                    <div className="text-[11px] opacity-80 flex items-center justify-between">
                      <span>{ev.courseName}</span>
                      <span className="font-mono">{ev.dueDate}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>

      <MinEducNormativaModal
        isOpen={showNormativaModal}
        onClose={() => setShowNormativaModal(false)}
      />

      <InstitutionalCalendarModal
        isOpen={selectedCalendarDate !== null}
        selectedDate={selectedCalendarDate}
        eventsForDate={
          selectedCalendarDate ? eventsByDate.get(selectedCalendarDate) ?? [] : []
        }
        teachers={state.teachers}
        onClose={() => setSelectedCalendarDate(null)}
        onAddEvent={handleAddInstitutionalEvent}
        onDeleteEvent={handleDeleteInstitutionalEvent}
      />
    </div>
  );
};
