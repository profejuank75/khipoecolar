import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Lock,
  MessageSquare,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Course,
  Subject,
  TeacherProfile,
  UserRole,
  isManagementRole,
} from '../../types/education';
import {
  DocReviewNote,
  LeccionarioConfig,
  TEACHER_DOC_CATEGORY_LABELS,
  TEACHER_DOC_STATUS_LABELS,
  TeacherDocCategory,
  TeacherDocStatus,
  TeacherDocument,
  canAccessConfidentialDece,
} from '../../types/leccionario';

interface DocumentsPanelProps {
  documents: TeacherDocument[];
  courses: Course[];
  subjects: Subject[];
  currentTeacher: TeacherProfile;
  activeRole: UserRole;
  config: LeccionarioConfig;
  onSaveDocument: (docItem: TeacherDocument) => void;
  onAddReview: (docId: string, note: DocReviewNote) => void;
  onDeleteDocument: (docId: string) => void;
}

const STATUS_BADGE: Record<TeacherDocStatus, string> = {
  aprobado: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  por_revisar: 'bg-blue-50 text-blue-700 border-blue-200',
  con_observaciones: 'bg-amber-50 text-amber-800 border-amber-200',
  borrador: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const DocumentsPanel: React.FC<DocumentsPanelProps> = ({
  documents,
  courses,
  subjects,
  currentTeacher,
  activeRole,
  config,
  onSaveDocument,
  onAddReview,
  onDeleteDocument,
}) => {
  const canSeeDece = canAccessConfidentialDece(activeRole);
  const canReview = isManagementRole(activeRole) || activeRole === 'dece';

  const [tab, setTab] = useState<'planificaciones' | 'dece'>('planificaciones');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TeacherDocCategory>('pud');
  const [courseId, setCourseId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [objectives, setObjectives] = useState('');
  const [skills, setSkills] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSizeMb, setFileSizeMb] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const [reviewingDocId, setReviewingDocId] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState<TeacherDocStatus>('aprobado');
  const [reviewComment, setReviewComment] = useState('');

  const visibleDocs = useMemo(() => {
    return documents
      .filter((d) => {
        if (tab === 'dece') {
          if (!canSeeDece) return false;
          return d.category === 'dece_req' || d.isConfidential;
        }
        if (d.category === 'dece_req' || d.isConfidential) return false;
        if (canReview) return true;
        return d.responsibleTeacherId === currentTeacher.id;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [documents, tab, canSeeDece, canReview, currentTeacher.id]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = file.name.split('.').pop()?.toUpperCase() ?? '';
    const mb = Number((file.size / (1024 * 1024)).toFixed(2));
    if (ext && !config.allowedDocFormats.includes(ext)) {
      setFormErr(
        `Formato .${ext} no admitido. Formatos permitidos por la institución: ${config.allowedDocFormats.join(', ')}.`
      );
      return;
    }
    if (mb > config.maxDocSizeMb) {
      setFormErr(
        `El archivo pesa ${mb} MB y supera el límite configurado de ${config.maxDocSizeMb} MB.`
      );
      return;
    }
    setFormErr(null);
    setFileName(file.name);
    setFileSizeMb(String(mb));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      setFormErr('Ingresa el título del documento.');
      return;
    }
    const isConf = tab === 'dece' || category === 'dece_req';
    const ext = fileName ? fileName.split('.').pop()?.toUpperCase() : undefined;
    const newDoc: TeacherDocument = {
      id: `doc-${Date.now().toString(36)}`,
      category: isConf ? 'dece_req' : category,
      title: title.trim(),
      courseId: courseId || undefined,
      subjectId: subjectId || undefined,
      responsibleTeacherId: currentTeacher.id,
      responsibleTeacherName: currentTeacher.fullName,
      version: 1,
      status: 'por_revisar',
      isConfidential: isConf,
      fileName: fileName || undefined,
      fileFormat: ext,
      fileSizeMb: fileSizeMb ? Number(fileSizeMb) : undefined,
      objectivesSummary: objectives.trim() || undefined,
      skillsSummary: skills.trim() || undefined,
      dueDate: dueDate || undefined,
      reviewNotes: [],
      updatedAt: new Date().toISOString(),
    };
    onSaveDocument(newDoc);
    setTitle('');
    setObjectives('');
    setSkills('');
    setFileName('');
    setFileSizeMb('');
    setDueDate('');
    setFormErr(null);
    setShowForm(false);
  };

  const handleBumpVersion = (docItem: TeacherDocument) => {
    onSaveDocument({
      ...docItem,
      version: docItem.version + 1,
      status: 'por_revisar',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveReview = (docId: string) => {
    if (!reviewComment.trim()) return;
    onAddReview(docId, {
      id: `rev-${Date.now().toString(36)}`,
      at: new Date().toISOString().slice(0, 10),
      actor: currentTeacher.fullName,
      role: activeRole,
      status: reviewStatus,
      comment: reviewComment.trim(),
    });
    setReviewingDocId(null);
    setReviewComment('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('planificaciones')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'planificaciones'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Planificaciones (PCA / PUD / Informes)
          </button>
          {canSeeDece && (
            <button
              type="button"
              onClick={() => setTab('dece')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors ${
                tab === 'dece'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Lock className="w-3 h-3 text-violet-700" />
              <span>Requerimientos DECE</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setCategory(tab === 'dece' ? 'dece_req' : 'pud');
            setShowForm((v) => !v);
          }}
          className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{tab === 'dece' ? 'Nuevo requerimiento DECE' : 'Subir documento'}</span>
        </button>
      </div>

      <p className="text-xs text-slate-500">
        Formatos configurados: <strong>{config.allowedDocFormats.join(', ')}</strong> · Tamaño
        máximo: <strong>{config.maxDocSizeMb} MB</strong>. Los documentos aprobados pueden
        vincularse directamente desde el formulario de clase.
      </p>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h4 className="text-sm font-semibold text-slate-900">
            {tab === 'dece'
              ? 'Registrar requerimiento confidencial DECE'
              : 'Registrar documento o planificación docente'}
          </h4>
          {formErr && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {formErr}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Título *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. PUD Unidad 3 · Sensores y Automatización"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Categoría</label>
              <select
                value={tab === 'dece' ? 'dece_req' : category}
                onChange={(e) => setCategory(e.target.value as TeacherDocCategory)}
                disabled={tab === 'dece'}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg disabled:bg-slate-50"
              >
                {tab === 'dece' ? (
                  <option value="dece_req">Requerimiento DECE (Confidencial)</option>
                ) : (
                  <>
                    <option value="pca">PCA (Plan Curricular Anual)</option>
                    <option value="pud">PUD (Plan de Unidad Didáctica)</option>
                    <option value="informe">Informe Pedagógico</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Curso (opcional)
              </label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="">Aplica a varios cursos</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Materia (opcional)
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="">General / Todas</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Resumen de objetivos (para autocompletar el registro de clase)
              </label>
              <textarea
                rows={2}
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg resize-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Destrezas / indicadores clave (opcional)
              </label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Referencia de archivo ({config.allowedDocFormats.join(', ')})
              </label>
              <label className="flex items-center gap-2 px-3 py-2 text-xs border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span className="truncate text-slate-600">
                  {fileName
                    ? `${fileName}${fileSizeMb ? ` (${fileSizeMb} MB)` : ''}`
                    : 'Seleccionar archivo para validar formato y tamaño'}
                </span>
                <input type="file" onChange={handleFilePick} className="hidden" />
              </label>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha límite / revisión (opcional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              Guardar v.1
            </button>
          </div>
        </form>
      )}

      {/* Document tray */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {visibleDocs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No hay documentos registrados en esta bandeja todavía.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleDocs.map((d) => (
              <div key={d.id} className="p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        d.isConfidential
                          ? 'bg-violet-50 text-violet-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {d.isConfidential ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-slate-900">{d.title}</h4>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                            STATUS_BADGE[d.status]
                          }`}
                        >
                          {TEACHER_DOC_STATUS_LABELS[d.status]}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          v.{d.version}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {TEACHER_DOC_CATEGORY_LABELS[d.category]} · {d.responsibleTeacherName}
                        {d.fileName ? ` · ${d.fileName}` : ''}
                        {d.fileSizeMb ? ` (${d.fileSizeMb} MB)` : ''}
                        {d.dueDate ? ` · Vence: ${d.dueDate}` : ''}
                      </p>
                      {d.objectivesSummary && (
                        <p className="text-xs text-slate-600 mt-1.5">{d.objectivesSummary}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canReview && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingDocId(reviewingDocId === d.id ? null : d.id);
                          setReviewStatus(d.status);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Revisar</span>
                      </button>
                    )}
                    {(d.responsibleTeacherId === currentTeacher.id || canReview) && (
                      <button
                        type="button"
                        onClick={() => handleBumpVersion(d)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        Nueva versión
                      </button>
                    )}
                    {canReview && (
                      <button
                        type="button"
                        onClick={() => onDeleteDocument(d.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                        title="Eliminar documento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {reviewingDocId === d.id && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={reviewStatus}
                        onChange={(e) => setReviewStatus(e.target.value as TeacherDocStatus)}
                        className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      >
                        <option value="aprobado">Aprobado</option>
                        <option value="con_observaciones">Con observaciones</option>
                        <option value="por_revisar">Por revisar</option>
                        <option value="borrador">Devolver a borrador</option>
                      </select>
                      <input
                        type="text"
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Escribe la observación o confirmación de aprobación..."
                        className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveReview(d.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Registrar</span>
                      </button>
                    </div>
                  </div>
                )}

                {d.reviewNotes.length > 0 && (
                  <div className="pl-12 space-y-1">
                    {d.reviewNotes.map((rn) => (
                      <div key={rn.id} className="text-[11px] text-slate-600">
                        <span className="font-mono text-slate-400">{rn.at}</span> ·{' '}
                        <span className="font-medium text-slate-800">{rn.actor}</span> ({TEACHER_DOC_STATUS_LABELS[rn.status]}):{' '}
                        {rn.comment}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
