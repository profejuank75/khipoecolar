import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Lock,
  X,
} from 'lucide-react';
import { Activity, GradeEntry, Student } from '../types/education';
import {
  StudentSubmissionEvidencePayload,
  SubmissionExportMeta,
  SubmissionExportRow,
  decryptSubmissionEvidenceTxt,
  downloadSubmissionExcel,
  downloadSubmissionPdf,
  downloadSubmissionWordDoc,
  formatBytesCompact,
  validateExternalSubmissionUrl,
} from '../utils/submissionCrypto';

interface TeacherSubmissionModalProps {
  isOpen: boolean;
  activity: Activity | null;
  student: Student | null;
  gradeEntry?: GradeEntry;
  institutionName: string;
  courseName: string;
  subjectName: string;
  onClose: () => void;
}

export const TeacherSubmissionModal: React.FC<TeacherSubmissionModalProps> = ({
  isOpen,
  activity,
  student,
  gradeEntry,
  institutionName,
  courseName,
  subjectName,
  onClose,
}) => {
  const [payload, setPayload] = useState<StudentSubmissionEvidencePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!isOpen || !gradeEntry?.submissionEvidenceTxt) {
      setPayload(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void decryptSubmissionEvidenceTxt(gradeEntry.submissionEvidenceTxt).then((decoded) => {
      if (!cancelled) {
        setPayload(decoded);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, gradeEntry?.submissionEvidenceTxt]);

  if (!isOpen || !activity || !student) return null;

  const exportMeta: SubmissionExportMeta = {
    institutionName,
    courseName,
    subjectName,
    activityTitle: activity.title,
    dueDate: activity.dueDate,
    maxScore: activity.maxScore,
  };

  const singleRow: SubmissionExportRow[] = [
    {
      studentCode: student.code,
      studentName: student.fullName,
      submitted: Boolean(gradeEntry?.submittedByStudent),
      score: gradeEntry?.score ?? null,
      maxScore: activity.maxScore,
      payload,
    },
  ];

  const baseFileName = `Evidencia_${student.fullName.replace(/\s+/g, '_')}_${activity.title.replace(/\s+/g, '_').slice(0, 28)}`;

  const handleExcel = () => {
    downloadSubmissionExcel(singleRow, exportMeta, baseFileName);
  };

  const handleWord = () => {
    downloadSubmissionWordDoc(singleRow, exportMeta, baseFileName);
  };

  const handlePdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadSubmissionPdf(singleRow, exportMeta, baseFileName);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const safeUrl = validateExternalSubmissionUrl(payload?.externalUrl ?? '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-submission-modal-title"
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Evidencia descifrada en memoria · {subjectName}</span>
            </div>
            <h2
              id="teacher-submission-modal-title"
              className="text-base font-semibold text-white truncate"
            >
              {student.fullName} ({student.code})
            </h2>
            <p className="text-xs text-slate-300 truncate">{activity.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar evidencia"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Descifrando entrega `.txt` del estudiante...
            </div>
          ) : !payload ? (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-1">
              <p className="text-sm font-medium text-slate-800">
                {gradeEntry?.submittedByStudent
                  ? 'El estudiante marcó la tarea como entregada sin archivo ni texto adjunto.'
                  : 'Este estudiante aún no ha enviado evidencia.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 px-3.5 py-2.5 rounded-xl">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  Entregada el {new Date(payload.submittedAtIso).toLocaleString('es-EC')}
                </span>
                <span className="font-mono tabular-nums">
                  Nota:{' '}
                  {gradeEntry?.score !== null && gradeEntry?.score !== undefined
                    ? `${gradeEntry.score.toFixed(2)} / ${activity.maxScore}`
                    : 'Por calificar'}
                </span>
              </div>

              {/* Written response */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-700">
                  Respuesta / Reflexión escrita
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 whitespace-pre-wrap">
                  {payload.writtenResponse || 'Sin texto adjunto.'}
                </div>
              </div>

              {/* External URL */}
              {safeUrl.valid && safeUrl.normalized && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Enlace externo entregado
                  </div>
                  <a
                    href={safeUrl.normalized}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200 rounded-xl flex items-center justify-between gap-3 text-xs font-medium text-blue-800"
                  >
                    <span className="truncate font-mono">{safeUrl.normalized}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                </div>
              )}

              {/* Attachment preview */}
              {payload.attachment && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      Archivo adjunto ({payload.attachment.fileName})
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {formatBytesCompact(payload.attachment.finalSizeBytes)}
                    </span>
                  </div>

                  {payload.attachment.kind === 'image' ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 p-2">
                      <img
                        src={payload.attachment.dataUrl}
                        alt={payload.attachment.fileName}
                        className="max-h-80 mx-auto rounded-lg object-contain"
                      />
                    </div>
                  ) : (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-5 h-5 text-blue-700 shrink-0" />
                        <span className="text-xs font-medium text-slate-900 truncate">
                          {payload.attachment.fileName}
                        </span>
                      </div>
                      <a
                        href={payload.attachment.dataUrl}
                        download={payload.attachment.fileName}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Descargar</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer exports */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600 mr-1">
              Descargar reporte individual:
            </span>
            <button
              type="button"
              onClick={handleExcel}
              className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handlePdf}
              className="px-3 py-1.5 text-xs font-medium text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloadingPdf ? 'Generando...' : 'PDF (.pdf)'}</span>
            </button>
            <button
              type="button"
              onClick={handleWord}
              className="px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Word (.doc)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
