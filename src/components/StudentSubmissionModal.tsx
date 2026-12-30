import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  Lock,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Activity } from '../types/education';
import { ACTIVITY_TYPE_LABELS } from '../utils/evaluation';
import {
  StudentSubmissionAttachmentMeta,
  decryptSubmissionEvidenceTxt,
  encryptSubmissionEvidenceTxt,
  formatBytesCompact,
  processSubmissionFile,
  validateExternalSubmissionUrl,
} from '../utils/submissionCrypto';

interface StudentSubmissionModalProps {
  isOpen: boolean;
  activity: Activity | null;
  subjectName: string;
  studentId: string;
  studentName: string;
  existingEncryptedTxt?: string;
  isScored: boolean;
  scoreValue?: number | null;
  readOnly?: boolean;
  onClose: () => void;
  onConfirmSubmit: (encryptedTxt: string) => void;
}

export const StudentSubmissionModal: React.FC<StudentSubmissionModalProps> = ({
  isOpen,
  activity,
  subjectName,
  studentId,
  studentName,
  existingEncryptedTxt,
  isScored,
  scoreValue,
  readOnly = false,
  onClose,
  onConfirmSubmit,
}) => {
  const [writtenResponse, setWrittenResponse] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [attachment, setAttachment] = useState<StudentSubmissionAttachmentMeta | null>(null);
  const [submittedAtIso, setSubmittedAtIso] = useState<string | null>(null);
  const [processingFile, setProcessingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen || !activity) return;
    let cancelled = false;
    setErrorMsg(null);
    setWrittenResponse('');
    setExternalUrl('');
    setAttachment(null);
    setSubmittedAtIso(null);

    if (existingEncryptedTxt) {
      setLoadingExisting(true);
      void decryptSubmissionEvidenceTxt(existingEncryptedTxt).then((decoded) => {
        if (cancelled) return;
        if (decoded) {
          setWrittenResponse(decoded.writtenResponse ?? '');
          setExternalUrl(decoded.externalUrl ?? '');
          setAttachment(decoded.attachment ?? null);
          setSubmittedAtIso(decoded.submittedAtIso ?? null);
        }
        setLoadingExisting(false);
      });
    } else {
      setLoadingExisting(false);
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, activity?.id, existingEncryptedTxt]);

  if (!isOpen || !activity) return null;

  const isLockedView = readOnly || isScored;

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setProcessingFile(true);
    try {
      const processed = await processSubmissionFile(file);
      setAttachment(processed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo procesar el archivo seleccionado.'
      );
    } finally {
      setProcessingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedView) {
      onClose();
      return;
    }

    setErrorMsg(null);
    const trimmedText = writtenResponse.trim();
    const urlCheck = validateExternalSubmissionUrl(externalUrl);
    if (!urlCheck.valid) {
      setErrorMsg(urlCheck.error ?? 'Enlace externo inválido.');
      return;
    }

    if (!trimmedText && !urlCheck.normalized && !attachment) {
      setErrorMsg(
        'Agrega al menos una respuesta escrita, un enlace externo o un archivo/foto ligera antes de enviar.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const encryptedTxt = await encryptSubmissionEvidenceTxt({
        version: 1,
        activityId: activity.id,
        activityTitle: activity.title,
        subjectName,
        studentId,
        studentName,
        submittedAtIso: nowIso,
        writtenResponse: trimmedText,
        externalUrl: urlCheck.normalized,
        attachment,
      });
      onConfirmSubmit(encryptedTxt);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al cifrar y enviar tu entrega.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const urlPreview = validateExternalSubmissionUrl(externalUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-submission-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header matching student interface */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
              <span>{subjectName}</span>
              <span>·</span>
              <span>{ACTIVITY_TYPE_LABELS[activity.type]}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">Entrega {activity.dueDate}</span>
            </div>
            <h2
              id="student-submission-modal-title"
              className="text-base font-semibold text-white leading-snug"
            >
              {activity.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de entrega"
            className="p-1.5 text-slate-400 hover:text-white rounded-xl transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Evaluation criteria & deadline */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900">
                Criterios e instrucciones de evaluación
              </span>
              <span className="font-mono font-semibold text-blue-700 tabular-nums">
                Sobre {activity.maxScore.toFixed(2)} pts
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {activity.description || 'Cumplir con las indicaciones descritas por el docente.'}
            </p>
            {submittedAtIso && (
              <div className="pt-1.5 border-t border-slate-200/80 flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Último envío registrado:{' '}
                  <span className="font-mono tabular-nums">
                    {new Date(submittedAtIso).toLocaleString('es-EC')}
                  </span>
                </span>
              </div>
            )}
            {isScored && scoreValue !== null && scoreValue !== undefined && (
              <div className="text-[11px] font-semibold text-blue-700">
                Calificación asignada: {scoreValue.toFixed(2)} / {activity.maxScore.toFixed(2)} (entrega bloqueada)
              </div>
            )}
          </div>

          {loadingExisting ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Descifrando evidencia guardada...
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {/* Option 1: Written response / reflection */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-900">
                    1. Respuesta / Reflexión escrita
                  </label>
                  {!isLockedView && !writtenResponse && (
                    <button
                      type="button"
                      onClick={() =>
                        setWrittenResponse(
                          '• ¿Qué aprendí con esta actividad?:\n\n• ¿Qué fue lo más retador y cómo lo resolví?:\n'
                        )
                      }
                      className="text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      Usar guía metacognitiva
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  disabled={isLockedView}
                  value={writtenResponse}
                  onChange={(e) => setWrittenResponse(e.target.value)}
                  placeholder="Escribe aquí tu respuesta, explicación del procedimiento o reflexión breve..."
                  className="w-full p-3 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50 disabled:text-slate-700"
                />
              </div>

              {/* Option 2: External URL */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-900">
                  2. Enlace externo (Google Drive / OneDrive / Canva / Wokwi / Tinkercad)
                </label>
                <div className="relative flex items-center gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      disabled={isLockedView}
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="https://drive.google.com/... o https://wokwi.com/..."
                      className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
                    />
                  </div>
                  {urlPreview.valid && urlPreview.normalized && (
                    <a
                      href={urlPreview.normalized}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl inline-flex items-center gap-1 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Option 3: Lightweight compressed photo or PDF/TXT */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-900">
                  3. Subir Foto o Documento Ligero (máx. 2 MB)
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,.txt"
                  onChange={handleFilePicked}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFilePicked}
                  className="hidden"
                />

                {!isLockedView && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={processingFile}
                      onClick={() => cameraInputRef.current?.click()}
                      className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Camera className="w-4 h-4 text-blue-700" />
                      <span>Tomar Foto</span>
                    </button>
                    <button
                      type="button"
                      disabled={processingFile}
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Upload className="w-4 h-4 text-blue-700" />
                      <span>
                        {processingFile ? 'Comprimiendo...' : 'Archivo / Galería'}
                      </span>
                    </button>
                  </div>
                )}

                {attachment && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center gap-3">
                    {attachment.kind === 'image' ? (
                      <img
                        src={attachment.dataUrl}
                        alt={attachment.fileName}
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-blue-700" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {attachment.fileName}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-mono tabular-nums">
                        Peso final: {formatBytesCompact(attachment.finalSizeBytes)}
                        {attachment.originalSizeBytes > attachment.finalSizeBytes
                          ? ` (reducido de ${formatBytesCompact(attachment.originalSizeBytes)})`
                          : ''}
                      </div>
                    </div>

                    {!isLockedView ? (
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        aria-label="Quitar archivo adjunto"
                        className="p-2 text-slate-400 hover:text-red-700 rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <a
                        href={attachment.dataUrl}
                        download={attachment.fileName}
                        className="px-2.5 py-1.5 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-xl whitespace-nowrap"
                      >
                        Descargar
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>
                  Tu entrega se comprime y cifra en formato <span className="font-mono">.txt</span> seguro (AES-GCM) al enviarse.
                </span>
              </div>
            </>
          )}

          {/* Footer actions */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              {isLockedView ? 'Cerrar' : 'Cancelar'}
            </button>
            {!isLockedView && (
              <button
                type="submit"
                disabled={submitting || processingFile || loadingExisting}
                className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-xl inline-flex items-center gap-2 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {submitting ? 'Cifrando y enviando...' : 'Confirmar y Enviar Entrega'}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
