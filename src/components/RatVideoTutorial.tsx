import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileDown,
  FileText,
  GraduationCap,
  Pause,
  Play,
  PlayCircle,
  QrCode,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PortalSection } from './DashboardOverview';

interface RatVideoTutorialProps {
  onNavigateToSection: (section: PortalSection) => void;
}

interface TutorialChapter {
  id: number;
  title: string;
  shortTitle: string;
  durationSec: number;
  badge: string;
  legalRef: string;
  caption: string;
  narration: string;
  keyTakeaways: string[];
}

const CHAPTERS: TutorialChapter[] = [
  {
    id: 1,
    title: 'Activación Preventiva desde el Libro de Notas (< 7,00)',
    shortTitle: 'Detección < 7,00',
    durationSec: 15,
    badge: 'Paso 1 · Formativa / Sumativa',
    legalRef: 'Acuerdo MINEDEC-2026-00082-A · Art. 10',
    caption:
      'Cuando un estudiante obtiene menos de 7,00 puntos en evaluación formativa continua o al cierre del trimestre, presiona "Activar RAT" junto a su nota.',
    narration:
      'Paso uno: activación preventiva. Cada vez que una nota formativa o sumativa sea menor a siete sobre diez, la plataforma habilita el botón Activar RAT junto al estudiante para intervenir de inmediato sin esperar al final del trimestre.',
    keyTakeaways: [
      'Aplica de forma continua durante todo el trimestre (0,01 a 6,99).',
      'Precarga automáticamente curso, asignatura, trimestre y nota inicial.',
      'Diferencia automáticamente Refuerzo Art. 10/13 de Mejora Directa Art. 12.',
    ],
  },
  {
    id: 2,
    title: 'Notificación con Día, Fecha y Hora Exacta',
    shortTitle: 'Notificación Auditada',
    durationSec: 15,
    badge: 'Paso 2 · Bitácora Legal',
    legalRef: 'Corresponsabilidad Familiar · Art. 5 y 10.2',
    caption:
      'Envía la alerta al estudiante, al representante legal o a ambos; el sistema registra automáticamente día de la semana, fecha y hora exacta.',
    narration:
      'Paso dos: notificación auditada. En la pestaña Notificaciones puedes avisar al estudiante, al representante o a ambos hacia la App Familiar. Cada envío queda grabado en la bitácora con día exacto de la semana, fecha y hora.',
    keyTakeaways: [
      'Botones independientes: Estudiante, Representante o Ambos + App Familiar.',
      'Registro inalterable de Día (ej. Miércoles), Fecha y Hora exacta.',
      'La bitácora completa se imprime automáticamente dentro del acta PDF.',
    ],
  },
  {
    id: 3,
    title: 'Planificación DUA y Destrezas Priorizadas',
    shortTitle: 'Planificación DUA',
    durationSec: 15,
    badge: 'Paso 3 · Diseño Universal',
    legalRef: 'Estrategias DUA y Refuerzo · Art. 10.3',
    caption:
      'Selecciona las destrezas con criterio de desempeño del banco curricular, asigna estrategias metodológicas DUA y define las evidencias de recuperación.',
    narration:
      'Paso tres: planificación pedagógica DUA. Selecciona la destreza priorizada desde el banco institucional o agrega una nueva, escoge la estrategia del Diseño Universal para el Aprendizaje y registra las evidencias.',
    keyTakeaways: [
      'Banco reutilizable de destrezas por asignatura y nivel educativo.',
      'Catalogación de estrategias DUA, duración y responsable.',
      'Preparación para derivación DECE o evaluación psicopedagógica si persiste el rezago.',
    ],
  },
  {
    id: 4,
    title: 'Asistencia en 5 Jornadas y Promedio Truncado',
    shortTitle: '5 Jornadas y Nota',
    durationSec: 15,
    badge: 'Paso 4 · Cálculo Legal',
    legalRef: 'Sin Redondeo · Art. 8, 10.4 y 13',
    caption:
      'Marca las 5 jornadas de refuerzo vinculadas al leccionario y registra la nota de refuerzo: el sistema trunca a 2 decimales y aplica el tope normativo.',
    narration:
      'Paso cuatro: asistencia y cálculo truncado. Controla las cinco jornadas de refuerzo sincronizadas con asistencia y registra la nota adicional. El sistema promedia y trunca a dos decimales sin redondeo, aplicando el tope legal de siete o nueve puntos.',
    keyTakeaways: [
      'Promedio simple truncado a dos decimales, sin redondeo.',
      'Tope 7,00/10 en refuerzo (< 7,00) y tope 9,00/10 en mejora directa (7,01–8,99).',
      'Si la nueva evaluación es menor a la inicial, se conserva la nota inicial.',
    ],
  },
  {
    id: 5,
    title: 'Firma Digital Legal con Código QR y Sello OCR',
    shortTitle: 'Firma QR + OCR',
    durationSec: 15,
    badge: 'Paso 5 · Validez Legal',
    legalRef: 'Certificación Digital Sin Imagen de Firma',
    caption:
      'Genera un sello criptográfico SHA-256 con código QR escaneable y bloque OCR legible con día, fecha y hora exacta, sin usar imágenes manuscritas.',
    narration:
      'Paso cinco: firma digital legal. En lugar de colocar una imagen de firma manuscrita, ingresa tu nombre, cédula y cargo para emitir una firma criptográfica con código QR escaneable y bloque OCR exacto de día, fecha y hora.',
    keyTakeaways: [
      'Cero imágenes de firmas dibujadas o escaneadas en el documento.',
      'Código SHA-256 único + QR verificable desde cualquier lector.',
      'Bloque OCR monoespaciado con día, fecha, hora exacta y datos del firmante.',
    ],
  },
  {
    id: 6,
    title: 'Descarga del Acta en Hoja Membretada Andes College',
    shortTitle: 'Acta PDF Oficial',
    durationSec: 15,
    badge: 'Paso 6 · Expediente PDF',
    legalRef: 'Archivo Institucional Oficial',
    caption:
      'Descarga el informe final en PDF montado sobre la hoja membretada oficial de la Unidad Educativa Andes College, listo para archivo y auditoría.',
    narration:
      'Paso seis: descarga del acta oficial. Presiona Descargar Acta Membretada PDF para obtener el registro multipágina completo sobre el formato institucional de Andes College, incluyendo actividades, bitácora de notificaciones, QR y sello OCR.',
    keyTakeaways: [
      'Generación automática sobre la plantilla oficial de Andes College.',
      'Incluye datos generales, bitácora fechada, plan DUA, 5 jornadas e informe.',
      'Sincronizado en la nube para consulta del docente y coordinación.',
    ],
  },
];

const TOTAL_DURATION = CHAPTERS.reduce((acc, c) => acc + c.durationSec, 0);

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const RatVideoTutorial: React.FC<RatVideoTutorialProps> = ({
  onNavigateToSection,
}) => {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [chapterElapsed, setChapterElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.75 | 1 | 1.5>(1);
  const [subtitlesOn, setSubtitlesOn] = useState(true);
  const [audioOn, setAudioOn] = useState(false);
  const [completedChapters, setCompletedChapters] = useState<number[]>([]);
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const lastSpokenChapterRef = useRef<number | null>(null);

  const currentChapter = CHAPTERS[chapterIdx];
  const chapterProgressPct = Math.min(
    100,
    Math.round((chapterElapsed / currentChapter.durationSec) * 100)
  );

  const totalElapsed = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < chapterIdx; i += 1) {
      sum += CHAPTERS[i].durationSec;
    }
    return sum + chapterElapsed;
  }, [chapterIdx, chapterElapsed]);

  const stopSpeech = () => {
    if (speechSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech cleanup errors
      }
    }
  };

  useEffect(() => {
    return () => {
      stopSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isPlaying || !audioOn || !speechSupported) {
      if (!isPlaying || !audioOn) {
        stopSpeech();
        lastSpokenChapterRef.current = null;
      }
      return;
    }

    if (lastSpokenChapterRef.current !== currentChapter.id) {
      stopSpeech();
      try {
        const utterance = new SpeechSynthesisUtterance(currentChapter.narration);
        utterance.lang = 'es-EC';
        utterance.rate = playbackSpeed;
        window.speechSynthesis.speak(utterance);
        lastSpokenChapterRef.current = currentChapter.id;
      } catch {
        // ignore speech errors
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, audioOn, currentChapter.id, playbackSpeed]);

  useEffect(() => {
    if (!isPlaying) return undefined;

    const tickMs = 200;
    const timer = window.setInterval(() => {
      setChapterElapsed((prev) => {
        const next = prev + (tickMs / 1000) * playbackSpeed;
        if (next >= currentChapter.durationSec) {
          setCompletedChapters((done) =>
            done.includes(currentChapter.id) ? done : [...done, currentChapter.id]
          );
          if (chapterIdx < CHAPTERS.length - 1) {
            setChapterIdx((c) => c + 1);
            return 0;
          }
          setIsPlaying(false);
          return currentChapter.durationSec;
        }
        return next;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, chapterIdx, currentChapter.durationSec, currentChapter.id]);

  const handleSelectChapter = (idx: number, autoPlay = true) => {
    stopSpeech();
    lastSpokenChapterRef.current = null;
    setChapterIdx(idx);
    setChapterElapsed(0);
    if (autoPlay) {
      setIsPlaying(true);
    }
  };

  const handleTogglePlay = () => {
    if (
      !isPlaying &&
      chapterIdx === CHAPTERS.length - 1 &&
      chapterElapsed >= currentChapter.durationSec - 0.1
    ) {
      setChapterIdx(0);
      setChapterElapsed(0);
      lastSpokenChapterRef.current = null;
    }
    setIsPlaying((p) => !p);
  };

  const handleRestart = () => {
    stopSpeech();
    lastSpokenChapterRef.current = null;
    setChapterIdx(0);
    setChapterElapsed(0);
    setIsPlaying(true);
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    let targetSec = ratio * TOTAL_DURATION;

    for (let i = 0; i < CHAPTERS.length; i += 1) {
      if (targetSec <= CHAPTERS[i].durationSec || i === CHAPTERS.length - 1) {
        stopSpeech();
        lastSpokenChapterRef.current = null;
        setChapterIdx(i);
        setChapterElapsed(Math.min(CHAPTERS[i].durationSec, targetSec));
        break;
      }
      targetSec -= CHAPTERS[i].durationSec;
    }
  };

  // Visual stage frame state driven by chapterProgressPct
  const stepPhase = chapterProgressPct < 34 ? 1 : chapterProgressPct < 68 ? 2 : 3;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 border border-blue-200 rounded-md text-xs font-semibold text-blue-800 whitespace-nowrap shrink-0">
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Video Tutorial Interactivo · Módulo RAT 2026</span>
            </span>
            <span className="px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-md text-xs font-mono text-slate-700 whitespace-nowrap shrink-0">
              6 Capítulos · {formatClock(TOTAL_DURATION)}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
            Cómo operar la Ruta de Alerta Temprana (RAT) paso a paso
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-3xl">
            Videoguía práctica sobre detección preventiva (&lt; 7,00), notificación auditada por día y hora, refuerzo DUA, firma digital QR/OCR y emisión de acta en hoja membretada Andes College.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateToSection('notas')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <GraduationCap className="w-4 h-4 text-slate-600" />
            <span>Ir a Libro de Notas</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToSection('alertas')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors shadow-sm whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Abrir Módulo RAT</span>
          </button>
        </div>
      </div>

      {/* Main Player + Playlist Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Video Player Column */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
            {/* Top Video Title Overlay Bar */}
            <div className="px-4 sm:px-5 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/40 text-blue-300 font-semibold whitespace-nowrap shrink-0">
                  {currentChapter.badge}
                </span>
                <span className="text-slate-200 font-semibold truncate">
                  {currentChapter.title}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0 hidden sm:inline">
                {currentChapter.legalRef}
              </span>
            </div>

            {/* 16:9 Animated Instructional Screen */}
            <div className="relative aspect-video bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4 sm:p-6 flex flex-col justify-between overflow-hidden select-none">
              {/* Simulated App Frame Inside Video */}
              <div className="flex-1 flex items-center justify-center">
                {currentChapter.id === 1 && (
                  <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-4 sm:p-5 space-y-3 text-slate-900 transition-all">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-blue-700" />
                        <span className="text-xs font-bold text-slate-900">
                          Libro de Notas · 1.º BGU · Robótica Educativa
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        Evaluación Formativa Continua
                      </span>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-center text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <div className="col-span-5 font-semibold text-slate-800">
                        Mateo Sebastián Andrade
                      </div>
                      <div className="col-span-3 font-mono tabular-nums font-bold text-red-700">
                        5,80 / 10,00
                      </div>
                      <div className="col-span-4 flex justify-end">
                        <div
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap ${
                            stepPhase >= 2
                              ? 'bg-red-600 text-white ring-4 ring-red-200 scale-105'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Activar RAT</span>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`rounded-lg border p-3 text-xs transition-all duration-300 ${
                        stepPhase >= 3
                          ? 'bg-blue-50 border-blue-200 text-blue-900 opacity-100 translate-y-0'
                          : 'bg-slate-50 border-slate-200 text-slate-500 opacity-75'
                      }`}
                    >
                      <div className="font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-700" />
                        <span>
                          {stepPhase >= 3
                            ? 'Caso RAT precargado: Refuerzo Pedagógico (Art. 10) con nota base 5,80'
                            : 'Detectando calificación menor a 7,00 durante el trimestre...'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {currentChapter.id === 2 && (
                  <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-4 sm:p-5 space-y-3 text-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <Send className="w-4 h-4 text-blue-700" />
                        <span>Pestaña 2 · Notificaciones Auditadas</span>
                      </span>
                      <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Log Inalterable Activo
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <div
                        className={`p-2 rounded-lg border text-center font-semibold transition-all ${
                          stepPhase === 1
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        Notificar Estudiante
                      </div>
                      <div
                        className={`p-2 rounded-lg border text-center font-semibold transition-all ${
                          stepPhase === 2
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        Notificar Representante
                      </div>
                      <div
                        className={`p-2 rounded-lg border text-center font-semibold transition-all ${
                          stepPhase === 3
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        Notificar Ambos + App
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-hidden text-[11px]">
                      <div className="bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 grid grid-cols-12">
                        <span className="col-span-2">Día</span>
                        <span className="col-span-3">Fecha</span>
                        <span className="col-span-2">Hora</span>
                        <span className="col-span-5">Destinatario</span>
                      </div>
                      <div className="divide-y divide-slate-100 font-mono tabular-nums">
                        <div className="px-3 py-2 grid grid-cols-12 text-slate-800">
                          <span className="col-span-2 font-sans font-semibold">Miércoles</span>
                          <span className="col-span-3">23/12/2026</span>
                          <span className="col-span-2">09:14:18</span>
                          <span className="col-span-5 font-sans">Estudiante</span>
                        </div>
                        {stepPhase >= 2 && (
                          <div className="px-3 py-2 grid grid-cols-12 bg-blue-50/70 text-blue-950">
                            <span className="col-span-2 font-sans font-semibold">Miércoles</span>
                            <span className="col-span-3">23/12/2026</span>
                            <span className="col-span-2">09:15:05</span>
                            <span className="col-span-5 font-sans">Representante Legal</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {currentChapter.id === 3 && (
                  <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-4 sm:p-5 space-y-3 text-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-blue-700" />
                        <span>Pestaña 3 · Planificación DUA y Banco de Destrezas</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {stepPhase}/3 Componentes
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div
                        className={`p-3 rounded-lg border transition-all ${
                          stepPhase >= 1
                            ? 'bg-blue-50/60 border-blue-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                          1. Destreza del Banco
                        </div>
                        <p className="font-semibold text-slate-800 mt-1">
                          CE.BT.ROB.5.1 · Diseña circuitos con sensores ultrasónicos y control PWM.
                        </p>
                      </div>

                      <div
                        className={`p-3 rounded-lg border transition-all ${
                          stepPhase >= 2
                            ? 'bg-emerald-50/60 border-emerald-200'
                            : 'bg-slate-50 border-slate-200 opacity-60'
                        }`}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          2. Estrategia DUA Aplicada
                        </div>
                        <p className="font-semibold text-slate-800 mt-1">
                          Múltiples medios de representación: guía visual paso a paso + práctica guiada.
                        </p>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                      <span className="text-slate-700 font-medium">
                        Evidencia registrada en expediente RAT:
                      </span>
                      <span className="font-semibold text-blue-700">
                        {stepPhase >= 3 ? 'Rúbrica de taller práctico + lista de cotejo' : 'Pendiente de asignación'}
                      </span>
                    </div>
                  </div>
                )}

                {currentChapter.id === 4 && (
                  <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-4 sm:p-5 space-y-3 text-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <CalendarCheck className="w-4 h-4 text-blue-700" />
                        <span>Pestaña 4 · 5 Jornadas y Promedio Truncado</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        Sin Redondeo · Art. 8
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2 text-center text-xs">
                      {[1, 2, 3, 4, 5].map((day) => {
                        const checked = stepPhase >= 2 || day <= 3;
                        return (
                          <div
                            key={day}
                            className={`p-2 rounded-lg border font-medium ${
                              checked
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : 'bg-slate-50 border-slate-200 text-slate-500'
                            }`}
                          >
                            <div>Día {day}</div>
                            <div className="font-mono text-[11px] font-bold mt-0.5">
                              {checked ? 'ASISTIÓ' : 'PEND.'}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[10px] text-slate-500 font-semibold">Nota Inicial</div>
                        <div className="text-base font-mono tabular-nums font-bold text-red-700">
                          5,80
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[10px] text-slate-500 font-semibold">Nota Refuerzo</div>
                        <div className="text-base font-mono tabular-nums font-bold text-blue-700">
                          {stepPhase >= 2 ? '8,40' : '—'}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                        <div className="text-[10px] text-blue-800 font-semibold">
                          Final Truncada (Tope 7,00)
                        </div>
                        <div className="text-base font-mono tabular-nums font-bold text-blue-900">
                          {stepPhase >= 3 ? '7,00' : stepPhase === 2 ? '7,10 →' : '—'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {currentChapter.id === 5 && (
                  <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-4 sm:p-5 space-y-3 text-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <QrCode className="w-4 h-4 text-blue-700" />
                        <span>Firma Digital Legal · QR + Bloque OCR Verificable</span>
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Sin Imagen de Firma
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <div className="w-24 h-24 rounded-lg bg-white border border-slate-300 p-2 shrink-0 flex items-center justify-center">
                        <QrCode className="w-16 h-16 text-slate-900" />
                      </div>
                      <div className="flex-1 w-full bg-slate-900 text-emerald-300 font-mono text-[10px] leading-relaxed p-3 rounded-lg border border-slate-700">
                        <div>=== SELLO OCR FIRMA DIGITAL KHIPUESCOLAR ===</div>
                        <div>FIRMADO_POR: Ing. Juan Montenegro | CI: 0602914533</div>
                        <div>DIA_ACCION: Miércoles | FECHA: 23/12/2026 | HORA: 09:16:04</div>
                        <div>HASH_SHA256: {stepPhase >= 2 ? 'KHP-RAT-8F4A21C9E0B7' : 'GENERANDO_SELLO...'}</div>
                      </div>
                    </div>
                  </div>
                )}

                {currentChapter.id === 6 && (
                  <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-4 sm:p-5 space-y-3 text-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <FileDown className="w-4 h-4 text-blue-700" />
                        <span>Acta Oficial RAT · Hoja Membretada Andes College</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        .pdf Multipágina
                      </span>
                    </div>

                    <div className="border-2 border-slate-300 rounded-lg p-3 bg-slate-50 space-y-2">
                      <div className="flex items-center justify-between border-b-2 border-amber-500/70 pb-2">
                        <div className="text-xs font-bold text-slate-900">
                          UNIDAD EDUCATIVA “ANDES COLLEGE”
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          Educación a otro nivel...
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-700">
                        <div>1. Datos del caso y asignatura</div>
                        <div>2. Calificación inicial y tope Art. 10</div>
                        <div>3. Bitácora con Día, Fecha y Hora</div>
                        <div>4. Plan DUA + 5 Jornadas + QR/OCR</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-600">
                        Estado del documento: <strong className="text-emerald-700">Listo para archivo institucional</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-700 text-white font-semibold">
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Acta_RAT_Andes_College.pdf</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Subtitles Track */}
              {subtitlesOn && (
                <div className="mt-3 mx-auto max-w-2xl bg-slate-950/90 border border-slate-700/80 rounded-lg px-4 py-2 text-center">
                  <p className="text-xs sm:text-sm text-white leading-snug">
                    {currentChapter.caption}
                  </p>
                </div>
              )}
            </div>

            {/* Scrubber & Controls Footer */}
            <div className="bg-slate-900 border-t border-slate-800 px-4 py-3 space-y-3">
              {/* Clickable Progress Bar */}
              <div
                role="slider"
                aria-label="Línea de tiempo del tutorial"
                aria-valuemin={0}
                aria-valuemax={TOTAL_DURATION}
                aria-valuenow={Math.round(totalElapsed)}
                tabIndex={0}
                onClick={handleTimelineClick}
                className="relative h-2.5 bg-slate-800 rounded-md cursor-pointer overflow-hidden flex"
              >
                <div
                  className="h-full bg-blue-500 transition-all duration-150"
                  style={{ width: `${Math.min(100, (totalElapsed / TOTAL_DURATION) * 100)}%` }}
                />
                {CHAPTERS.slice(1).map((_, idx) => (
                  <div
                    key={idx}
                    style={{ left: `${((idx + 1) / CHAPTERS.length) * 100}%` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-slate-950/90"
                  />
                ))}
              </div>

              {/* Control Buttons Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pausar</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Reproducir</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectChapter(Math.max(0, chapterIdx - 1), isPlaying)}
                    disabled={chapterIdx === 0}
                    title="Capítulo anterior"
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleSelectChapter(Math.min(CHAPTERS.length - 1, chapterIdx + 1), isPlaying)
                    }
                    disabled={chapterIdx === CHAPTERS.length - 1}
                    title="Siguiente capítulo"
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    title="Reiniciar tutorial"
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <span className="font-mono tabular-nums text-[11px] text-slate-400 ml-1 whitespace-nowrap">
                    {formatClock(totalElapsed)} / {formatClock(TOTAL_DURATION)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5 bg-slate-800 p-0.5 rounded-lg">
                    {([0.75, 1, 1.5] as const).map((speed) => (
                      <button
                        key={speed}
                        type="button"
                        onClick={() => setPlaybackSpeed(speed)}
                        className={`px-2 py-1 text-[11px] font-mono rounded-md transition-colors whitespace-nowrap ${
                          playbackSpeed === speed
                            ? 'bg-blue-600 text-white font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {speed}x
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSubtitlesOn((s) => !s)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      subtitlesOn
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Subtitles className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Subtítulos</span>
                  </button>

                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => setAudioOn((a) => !a)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        audioOn
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {audioOn ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      <span className="hidden sm:inline">
                        {audioOn ? 'Voz Activa' : 'Narración Voz'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Current Chapter Operational Takeaways */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-blue-700" />
                <span>Puntos clave del Capítulo {currentChapter.id}: {currentChapter.shortTitle}</span>
              </h2>
              <span className="text-[11px] font-mono text-slate-500">
                Progreso capítulo: {chapterProgressPct}%
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {currentChapter.keyTakeaways.map((point, i) => (
                <div
                  key={i}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Clickable Chapter Playlist & Quick Checklist */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900">
                Capítulos del Video RAT
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {completedChapters.length}/{CHAPTERS.length} vistos
              </span>
            </div>

            <div className="space-y-2">
              {CHAPTERS.map((chap, idx) => {
                const active = idx === chapterIdx;
                const done = completedChapters.includes(chap.id);
                return (
                  <button
                    key={chap.id}
                    type="button"
                    onClick={() => handleSelectChapter(idx, true)}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                      active
                        ? 'bg-blue-50 border-blue-300 shadow-xs'
                        : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-mono font-bold shrink-0 mt-0.5 ${
                        active
                          ? 'bg-blue-700 text-white'
                          : done
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-slate-300 text-slate-700'
                      }`}
                    >
                      {done && !active ? '✓' : chap.id}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            active ? 'text-blue-950' : 'text-slate-900'
                          }`}
                        >
                          {chap.shortTitle}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          0:{String(chap.durationSec).padStart(2, '0')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">
                        {chap.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
            <h4 className="text-xs font-display font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Recordatorio de Cumplimiento Legal</span>
            </h4>
            <ul className="space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  Toda notificación emitida guarda automáticamente día, fecha y hora exacta en el expediente.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <QrCode className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  El acta se valida únicamente mediante firma digital criptográfica QR y bloque OCR, sin imágenes manuscritas.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FileText className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  Si luego del refuerzo el promedio sigue menor a 7,00, coordina DECE y evaluación psicopedagógica.
                </span>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => onNavigateToSection('alertas')}
              className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>Ir ahora a Gestionar Alertas RAT</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
