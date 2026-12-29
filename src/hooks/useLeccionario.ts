import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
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
import { useSchool } from '../context/SchoolContext';
import { db, isTrustedCloudUser } from '../firebase';

const LECCIONARIO_STORAGE_KEY = 'khipuescolar_leccionario_v1';
const LECCIONARIO_CHANNEL = 'khipuescolar_leccionario_sync_v1';

function toSafeItemId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `lec-${Date.now()}`;
}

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
  const { authReady, membershipReady, firebaseUser, activeSchoolId } = useSchool();
  const [lecState, setLecState] = useState<LeccionarioState>(loadLeccionarioState);
  const lecStateRef = useRef<LeccionarioState>(lecState);
  const deletedIdsRef = useRef<Set<string>>(new Set());
  const backfilledUidRef = useRef<string | null>(null);

  useEffect(() => {
    lecStateRef.current = lecState;
  }, [lecState]);

  const persistLocal = useCallback((next: LeccionarioState) => {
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
  }, []);

  const commit = useCallback(
    (updater: (prev: LeccionarioState) => LeccionarioState) => {
      setLecState((prev) => {
        const next = updater(prev);
        persistLocal(next);
        return next;
      });
    },
    [persistLocal]
  );

  const upsertCloudItem = useCallback(
    async (kind: 'lesson' | 'document' | 'visit' | 'config', rawId: string, value: unknown) => {
      if (!isTrustedCloudUser(firebaseUser) || !activeSchoolId) return;
      const uid = activeSchoolId;
      const docId = toSafeItemId(rawId);
      const payload = JSON.stringify(value);
      if (payload.length < 2 || payload.length > 50000) return;
      const updatedAtIso = new Date().toISOString().slice(0, 40);
      const itemRef = doc(db, 'schools', uid, 'leccionarioItems', docId);
      try {
        const snap = await getDoc(itemRef);
        if (snap.exists()) {
          await updateDoc(itemRef, {
            kind,
            payload,
            updatedAtIso,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(itemRef, {
            kind,
            payload,
            updatedAtIso,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('Error sincronizando Leccionario:', docId, err);
      }
    },
    [firebaseUser, activeSchoolId]
  );

  const deleteCloudItem = useCallback(
    async (rawId: string) => {
      const docId = toSafeItemId(rawId);
      deletedIdsRef.current.add(docId);
      if (!isTrustedCloudUser(firebaseUser) || !activeSchoolId) return;
      const uid = activeSchoolId;
      try {
        await deleteDoc(doc(db, 'schools', uid, 'leccionarioItems', docId));
      } catch (err) {
        console.warn('Error eliminando registro de Leccionario:', docId, err);
      }
    },
    [firebaseUser, activeSchoolId]
  );

  // Real-time Firestore listener for Leccionario items
  useEffect(() => {
    if (!authReady || !membershipReady || !isTrustedCloudUser(firebaseUser) || !activeSchoolId) return;
    const uid = activeSchoolId;
    const q = query(
      collection(db, 'schools', uid, 'leccionarioItems'),
      where('ownerId', '==', uid),
      limit(500)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const cloudLessons: LessonRecord[] = [];
        const cloudDocs: TeacherDocument[] = [];
        const cloudVisits: ClassroomVisit[] = [];
        let cloudConfig: LeccionarioConfig | null = null;
        const cloudLessonIds = new Set<string>();
        const cloudDocIds = new Set<string>();
        const cloudVisitIds = new Set<string>();

        for (const d of snapshot.docs) {
          const data = d.data() as { kind?: string; payload?: string };
          if (typeof data.payload !== 'string') continue;
          try {
            const parsed = JSON.parse(data.payload);
            if (data.kind === 'lesson' && parsed?.id) {
              cloudLessons.push(parsed as LessonRecord);
              cloudLessonIds.add(toSafeItemId(parsed.id));
            } else if (data.kind === 'document' && parsed?.id) {
              cloudDocs.push(parsed as TeacherDocument);
              cloudDocIds.add(toSafeItemId(parsed.id));
            } else if (data.kind === 'visit' && parsed?.id) {
              cloudVisits.push(parsed as ClassroomVisit);
              cloudVisitIds.add(toSafeItemId(parsed.id));
            } else if (data.kind === 'config' && parsed && typeof parsed === 'object') {
              cloudConfig = {
                ...DEFAULT_LECCIONARIO_CONFIG,
                ...(parsed as Partial<LeccionarioConfig>),
              };
            }
          } catch {
            // ignore malformed item
          }
        }

        // One-time backfill of local-only items when this browser has data not yet in Firestore
        if (backfilledUidRef.current !== uid) {
          backfilledUidRef.current = uid;
          const localSnap = lecStateRef.current;
          for (const l of localSnap.lessons) {
            if (!cloudLessonIds.has(toSafeItemId(l.id)) && !deletedIdsRef.current.has(toSafeItemId(l.id))) {
              void upsertCloudItem('lesson', l.id, l);
            }
          }
          for (const docItem of localSnap.documents) {
            if (!cloudDocIds.has(toSafeItemId(docItem.id)) && !deletedIdsRef.current.has(toSafeItemId(docItem.id))) {
              void upsertCloudItem('document', docItem.id, docItem);
            }
          }
          for (const v of localSnap.visits) {
            if (!cloudVisitIds.has(toSafeItemId(v.id)) && !deletedIdsRef.current.has(toSafeItemId(v.id))) {
              void upsertCloudItem('visit', v.id, v);
            }
          }
          if (!cloudConfig) {
            void upsertCloudItem('config', 'config-main', localSnap.config);
          }
        }

        if (snapshot.empty) return;

        setLecState((prev) => {
          const mergedLessons = [
            ...cloudLessons,
            ...prev.lessons.filter(
              (l) => !cloudLessonIds.has(toSafeItemId(l.id)) && !deletedIdsRef.current.has(toSafeItemId(l.id))
            ),
          ].sort((a, b) => (b.updatedAt ?? b.date ?? '').localeCompare(a.updatedAt ?? a.date ?? ''));

          const mergedDocs = [
            ...cloudDocs,
            ...prev.documents.filter(
              (d) => !cloudDocIds.has(toSafeItemId(d.id)) && !deletedIdsRef.current.has(toSafeItemId(d.id))
            ),
          ];

          const mergedVisits = [
            ...cloudVisits,
            ...prev.visits.filter(
              (v) => !cloudVisitIds.has(toSafeItemId(v.id)) && !deletedIdsRef.current.has(toSafeItemId(v.id))
            ),
          ];

          const next: LeccionarioState = {
            config: cloudConfig ?? prev.config,
            lessons: mergedLessons,
            documents: mergedDocs,
            visits: mergedVisits,
          };
          persistLocal(next);
          return next;
        });
      },
      (err) => {
        console.warn('Listener de Leccionario pendiente:', err);
      }
    );

    return unsub;
  }, [authReady, membershipReady, firebaseUser, activeSchoolId, persistLocal, upsertCloudItem]);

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
      deletedIdsRef.current.delete(toSafeItemId(record.id));
      commit((prev) => {
        const idx = prev.lessons.findIndex((l) => l.id === record.id);
        const lessons =
          idx >= 0
            ? prev.lessons.map((l) => (l.id === record.id ? record : l))
            : [record, ...prev.lessons];
        return { ...prev, lessons };
      });
      void upsertCloudItem('lesson', record.id, record);
      return { ok: true };
    },
    [commit, lecState.lessons, lecState.config, upsertCloudItem]
  );

  const deleteLessonRecord = useCallback(
    (lessonId: string) => {
      commit((prev) => ({
        ...prev,
        lessons: prev.lessons.filter((l) => l.id !== lessonId),
      }));
      void deleteCloudItem(lessonId);
    },
    [commit, deleteCloudItem]
  );

  const saveDocument = useCallback(
    (docItem: TeacherDocument) => {
      deletedIdsRef.current.delete(toSafeItemId(docItem.id));
      commit((prev) => {
        const idx = prev.documents.findIndex((d) => d.id === docItem.id);
        const documents =
          idx >= 0
            ? prev.documents.map((d) => (d.id === docItem.id ? docItem : d))
            : [docItem, ...prev.documents];
        return { ...prev, documents };
      });
      void upsertCloudItem('document', docItem.id, docItem);
    },
    [commit, upsertCloudItem]
  );

  const addDocumentReview = useCallback(
    (docId: string, note: DocReviewNote) => {
      let updatedDoc: TeacherDocument | null = null;
      commit((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => {
          if (d.id !== docId) return d;
          updatedDoc = {
            ...d,
            status: note.status,
            reviewNotes: [note, ...d.reviewNotes],
            updatedAt: new Date().toISOString(),
          };
          return updatedDoc;
        }),
      }));
      if (updatedDoc) {
        void upsertCloudItem('document', docId, updatedDoc);
      }
    },
    [commit, upsertCloudItem]
  );

  const deleteDocument = useCallback(
    (docId: string) => {
      commit((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== docId),
      }));
      void deleteCloudItem(docId);
    },
    [commit, deleteCloudItem]
  );

  const saveVisit = useCallback(
    (visit: ClassroomVisit) => {
      deletedIdsRef.current.delete(toSafeItemId(visit.id));
      commit((prev) => {
        const idx = prev.visits.findIndex((v) => v.id === visit.id);
        const visits =
          idx >= 0
            ? prev.visits.map((v) => (v.id === visit.id ? visit : v))
            : [visit, ...prev.visits];
        return { ...prev, visits };
      });
      void upsertCloudItem('visit', visit.id, visit);
    },
    [commit, upsertCloudItem]
  );

  const deleteVisit = useCallback(
    (visitId: string) => {
      commit((prev) => ({
        ...prev,
        visits: prev.visits.filter((v) => v.id !== visitId),
      }));
      void deleteCloudItem(visitId);
    },
    [commit, deleteCloudItem]
  );

  const updateConfig = useCallback(
    (config: LeccionarioConfig) => {
      commit((prev) => ({ ...prev, config }));
      void upsertCloudItem('config', 'config-main', config);
    },
    [commit, upsertCloudItem]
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
      const nextConfig = {
        ...DEFAULT_LECCIONARIO_CONFIG,
        ...(data.config ?? {}),
      };
      const nextLessons = data.lessons ?? [];
      const nextDocs = data.documents ?? [];
      const nextVisits = Array.isArray(data.visits) ? data.visits : [];
      deletedIdsRef.current.clear();
      commit(() => ({
        config: nextConfig,
        lessons: nextLessons,
        documents: nextDocs,
        visits: nextVisits,
      }));
      void upsertCloudItem('config', 'config-main', nextConfig);
      for (const l of nextLessons) void upsertCloudItem('lesson', l.id, l);
      for (const d of nextDocs) void upsertCloudItem('document', d.id, d);
      for (const v of nextVisits) void upsertCloudItem('visit', v.id, v);
      return {
        ok: true,
        message: `Leccionario restaurado (${nextLessons.length} registro(s), ${nextDocs.length} documento(s)).`,
      };
    },
    [commit, upsertCloudItem]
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
