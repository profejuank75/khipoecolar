import { useCallback, useEffect, useState } from 'react';
import {
  ClassroomVisit,
  DocReviewNote,
  LeccionarioConfig,
  LeccionarioState,
  LessonRecord,
  TeacherDocument,
  checkLessonRegistrationRestriction,
} from '../types/leccionario';
import { loadInstitutionalEvents } from '../data/institutionalSchedule';

const LECCIONARIO_STORAGE_KEY = 'khipuescolar_leccionario_v1';
const LECCIONARIO_CHANNEL = 'khipuescolar_leccionario_sync_v1';

export const DEFAULT_LECCIONARIO_CONFIG: LeccionarioConfig = {
  maxHomeworkPerCoursePerWeek: 4,
  maxMaterialsPerCoursePerWeek: 2,
  allowConsecutiveGrouping: true,
  allowedDocFormats: ['DOCX', 'XLSX', 'XLS', 'PDF'],
  maxDocSizeMb: 60,
  convivenciaCauses: [
    'Actividad o tarea pendiente sin justificación',
    'Interrupción reiterada del desarrollo de la clase',
    'Uso no autorizado de dispositivos electrónicos',
    'Falta de material solicitado para la práctica',
    'Trato irrespetuoso entre pares o hacia el personal',
    'Descuido del aula o equipamiento de laboratorio',
  ],
  holidays: [
    {
      id: 'hol-1',
      date: '2026-12-25',
      label: 'Navidad (Feriado Nacional)',
      kind: 'feriado',
    },
    {
      id: 'hol-2',
      date: '2027-01-01',
      label: 'Año Nuevo (Feriado Nacional)',
      kind: 'feriado',
    },
  ],
  ratAlertAbsenceThreshold: 2,
  ratAlertIncidentThreshold: 2,
  enforceDailyWindow: true,
  dailyCutoffTime: '15:00',
};

function createInitialLeccionarioState(): LeccionarioState {
  const now = new Date().toISOString();
  return {
    config: DEFAULT_LECCIONARIO_CONFIG,
    lessons: [],
    documents: [
      {
        id: 'doc-pca-demo',
        category: 'pca',
        title: 'PCA · Robótica Educativa y Computación',
        responsibleTeacherId: 'tch-main',
        responsibleTeacherName: 'Ing. Juan Montenegro',
        version: 2,
        status: 'aprobado',
        isConfidential: false,
        fileName: 'PCA_Robotica_Computacion_2026.pdf',
        fileFormat: 'PDF',
        fileSizeMb: 2.4,
        objectivesSummary:
          'Aplicar pensamiento computacional, electrónica básica y diseño de prototipos interactivos en EGB y BGU.',
        skillsSummary:
          'Identifica entradas/salidas digitales, programa estructuras de control y documenta prácticas en laboratorio.',
        reviewNotes: [
          {
            id: 'rev-1',
            at: now.slice(0, 10),
            actor: 'Coordinación Académica',
            role: 'coordinador',
            status: 'aprobado',
            comment: 'Alineado al MIEE institucional 2026–2030. Aprobado para uso en el leccionario.',
          },
        ],
        updatedAt: now,
      },
      {
        id: 'doc-pud-demo',
        category: 'pud',
        title: 'PUD Unidad 2 · Lógica y Actuadores',
        responsibleTeacherId: 'tch-main',
        responsibleTeacherName: 'Ing. Juan Montenegro',
        version: 1,
        status: 'por_revisar',
        isConfidential: false,
        fileName: 'PUD_Unidad2_Logica_Actuadores.docx',
        fileFormat: 'DOCX',
        fileSizeMb: 1.1,
        objectivesSummary:
          'Diseñar circuitos seguros de control con sensores y actuadores con evidencia práctica en equipo.',
        skillsSummary:
          'Construye prototipos funcionales, verifica conexiones y registra hallazgos en informe técnico.',
        reviewNotes: [],
        updatedAt: now,
      },
      {
        id: 'doc-dece-demo',
        category: 'dece_req',
        title: 'Matriz de Seguimiento Psicoeducativo · Trimestre 1',
        responsibleTeacherId: 'tch-sec',
        responsibleTeacherName: 'POMBOZA CAIZA YOSELIN SOLANGE',
        version: 1,
        status: 'por_revisar',
        isConfidential: true,
        dueDate: '2027-01-15',
        fileName: 'Requerimiento_DECE_T1.xlsx',
        fileFormat: 'XLSX',
        fileSizeMb: 0.8,
        objectivesSummary:
          'Documento de acceso restringido. Solo personal autorizado (DECE, Rectorado, Secretaría y Coordinación).',
        reviewNotes: [],
        updatedAt: now,
      },
    ],
    visits: [],
  };
}

function loadLeccionarioState(): LeccionarioState {
  try {
    const raw = localStorage.getItem(LECCIONARIO_STORAGE_KEY);
    if (!raw) return createInitialLeccionarioState();
    const parsed = JSON.parse(raw) as Partial<LeccionarioState>;
    if (!parsed || typeof parsed !== 'object') return createInitialLeccionarioState();
    return {
      config: {
        ...DEFAULT_LECCIONARIO_CONFIG,
        ...(parsed.config ?? {}),
        allowedDocFormats: Array.isArray(parsed.config?.allowedDocFormats)
          ? parsed.config.allowedDocFormats
          : DEFAULT_LECCIONARIO_CONFIG.allowedDocFormats,
        convivenciaCauses: Array.isArray(parsed.config?.convivenciaCauses)
          ? parsed.config.convivenciaCauses
          : DEFAULT_LECCIONARIO_CONFIG.convivenciaCauses,
        holidays: Array.isArray(parsed.config?.holidays)
          ? parsed.config.holidays
          : DEFAULT_LECCIONARIO_CONFIG.holidays,
        enforceDailyWindow:
          typeof parsed.config?.enforceDailyWindow === 'boolean'
            ? parsed.config.enforceDailyWindow
            : DEFAULT_LECCIONARIO_CONFIG.enforceDailyWindow,
        dailyCutoffTime:
          typeof parsed.config?.dailyCutoffTime === 'string' &&
          /^\d{1,2}:\d{2}$/.test(parsed.config.dailyCutoffTime)
            ? parsed.config.dailyCutoffTime
            : DEFAULT_LECCIONARIO_CONFIG.dailyCutoffTime,
      },
      lessons: Array.isArray(parsed.lessons) ? parsed.lessons : [],
      documents: Array.isArray(parsed.documents)
        ? parsed.documents
        : createInitialLeccionarioState().documents,
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
    };
  } catch {
    return createInitialLeccionarioState();
  }
}

export function useLeccionario() {
  const [lecState, setLecState] = useState<LeccionarioState>(loadLeccionarioState);

  const commit = useCallback((updater: (prev: LeccionarioState) => LeccionarioState) => {
    setLecState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(LECCIONARIO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(LECCIONARIO_CHANNEL);
        ch.postMessage({ type: 'LECCIONARIO_SYNC', payload: next });
        ch.close();
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(LECCIONARIO_CHANNEL);
      ch.onmessage = (e) => {
        if (e.data?.type === 'LECCIONARIO_SYNC' && e.data.payload) {
          setLecState(e.data.payload as LeccionarioState);
        }
      };
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === LECCIONARIO_STORAGE_KEY && e.newValue) {
        try {
          setLecState(JSON.parse(e.newValue) as LeccionarioState);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      ch?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const saveLessonRecord = useCallback(
    (record: LessonRecord): { ok: boolean; error?: string } => {
      const institutionalHoliday = loadInstitutionalEvents().find(
        (ev) => ev.date === record.date && ev.category === 'Feriados'
      );
      const restriction = checkLessonRegistrationRestriction(
        record.date,
        lecState.config,
        institutionalHoliday?.title
      );
      if (!restriction.allowed) {
        return {
          ok: false,
          error:
            restriction.reason ??
            'No está permitido registrar clases fuera del día activo y horario establecido.',
        };
      }

      const existingConflict = lecState.lessons.find(
        (l) =>
          l.id !== record.id &&
          l.date === record.date &&
          l.courseId === record.courseId &&
          l.blockIndexes.some((b) => record.blockIndexes.includes(b))
      );
      if (existingConflict) {
        return {
          ok: false,
          error: `Ya existe un registro (${
            existingConflict.isReplacement ? 'reemplazo' : 'clase'
          }) para este curso y bloque en la fecha ${record.date}. Edita el registro existente para evitar duplicidad.`,
        };
      }
      commit((prev) => {
        const idx = prev.lessons.findIndex((l) => l.id === record.id);
        const lessons =
          idx >= 0
            ? prev.lessons.map((l) => (l.id === record.id ? record : l))
            : [record, ...prev.lessons];
        return { ...prev, lessons };
      });
      return { ok: true };
    },
    [commit, lecState.lessons, lecState.config]
  );

  const deleteLessonRecord = useCallback(
    (lessonId: string) => {
      commit((prev) => ({
        ...prev,
        lessons: prev.lessons.filter((l) => l.id !== lessonId),
      }));
    },
    [commit]
  );

  const saveDocument = useCallback(
    (docItem: TeacherDocument) => {
      commit((prev) => {
        const idx = prev.documents.findIndex((d) => d.id === docItem.id);
        const documents =
          idx >= 0
            ? prev.documents.map((d) => (d.id === docItem.id ? docItem : d))
            : [docItem, ...prev.documents];
        return { ...prev, documents };
      });
    },
    [commit]
  );

  const addDocumentReview = useCallback(
    (docId: string, note: DocReviewNote) => {
      commit((prev) => ({
        ...prev,
        documents: prev.documents.map((d) =>
          d.id === docId
            ? {
                ...d,
                status: note.status,
                reviewNotes: [note, ...d.reviewNotes],
                updatedAt: new Date().toISOString(),
              }
            : d
        ),
      }));
    },
    [commit]
  );

  const deleteDocument = useCallback(
    (docId: string) => {
      commit((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== docId),
      }));
    },
    [commit]
  );

  const saveVisit = useCallback(
    (visit: ClassroomVisit) => {
      commit((prev) => {
        const idx = prev.visits.findIndex((v) => v.id === visit.id);
        const visits =
          idx >= 0
            ? prev.visits.map((v) => (v.id === visit.id ? visit : v))
            : [visit, ...prev.visits];
        return { ...prev, visits };
      });
    },
    [commit]
  );

  const deleteVisit = useCallback(
    (visitId: string) => {
      commit((prev) => ({
        ...prev,
        visits: prev.visits.filter((v) => v.id !== visitId),
      }));
    },
    [commit]
  );

  const updateConfig = useCallback(
    (config: LeccionarioConfig) => {
      commit((prev) => ({ ...prev, config }));
    },
    [commit]
  );

  const importLeccionarioJson = useCallback(
    (payload: unknown): { ok: boolean; message: string } => {
      if (!payload || typeof payload !== 'object') {
        return { ok: false, message: 'El archivo no es un respaldo válido del Leccionario.' };
      }
      const raw = payload as Record<string, unknown>;
      const data =
        raw.data && typeof raw.data === 'object'
          ? (raw.data as Partial<LeccionarioState>)
          : (raw as Partial<LeccionarioState>);
      if (!Array.isArray(data.lessons) || !Array.isArray(data.documents)) {
        return {
          ok: false,
          message: 'El respaldo no contiene las listas de clases y documentos del Leccionario.',
        };
      }
      commit(() => ({
        config: {
          ...DEFAULT_LECCIONARIO_CONFIG,
          ...(data.config ?? {}),
        },
        lessons: data.lessons ?? [],
        documents: data.documents ?? [],
        visits: Array.isArray(data.visits) ? data.visits : [],
      }));
      return {
        ok: true,
        message: `Leccionario restaurado (${data.lessons.length} registro(s), ${data.documents.length} documento(s)).`,
      };
    },
    [commit]
  );

  return {
    lecState,
    saveLessonRecord,
    deleteLessonRecord,
    saveDocument,
    addDocumentReview,
    deleteDocument,
    saveVisit,
    deleteVisit,
    updateConfig,
    importLeccionarioJson,
  };
}

export function downloadCsvFile(filename: string, headers: string[], rows: string[][]): void {
  const esc = (cell: string) => `"${String(cell ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
