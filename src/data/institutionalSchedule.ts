export type ScheduleCategory =
  | 'Académico'
  | 'Institucional'
  | 'Feriados'
  | 'Cierres';

export interface InstitutionalEvent {
  id: string;
  date: string; // YYYY-MM-DD
  category: ScheduleCategory;
  title: string;
  isCustom?: boolean;
  createdBy?: string;
}

export const SCHEDULE_CATEGORIES: ScheduleCategory[] = [
  'Académico',
  'Institucional',
  'Feriados',
  'Cierres',
];

export const CATEGORY_STYLES: Record<
  ScheduleCategory,
  {
    dot: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    dayBg: string;
    dayText: string;
    dayRing: string;
    leftBorder: string;
    priority: number;
  }
> = {
  Feriados: {
    dot: 'bg-rose-500',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-700',
    badgeBorder: 'border-rose-200',
    dayBg: 'bg-rose-50 hover:bg-rose-100',
    dayText: 'text-rose-800',
    dayRing: 'ring-rose-200',
    leftBorder: 'border-l-rose-500',
    priority: 4,
  },
  Cierres: {
    dot: 'bg-amber-500',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    badgeBorder: 'border-amber-200',
    dayBg: 'bg-amber-50 hover:bg-amber-100',
    dayText: 'text-amber-900',
    dayRing: 'ring-amber-200',
    leftBorder: 'border-l-amber-500',
    priority: 3,
  },
  Institucional: {
    dot: 'bg-emerald-500',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    badgeBorder: 'border-emerald-200',
    dayBg: 'bg-emerald-50 hover:bg-emerald-100',
    dayText: 'text-emerald-900',
    dayRing: 'ring-emerald-200',
    leftBorder: 'border-l-emerald-500',
    priority: 2,
  },
  Académico: {
    dot: 'bg-blue-600',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    badgeBorder: 'border-blue-200',
    dayBg: 'bg-blue-50 hover:bg-blue-100',
    dayText: 'text-blue-800',
    dayRing: 'ring-blue-200',
    leftBorder: 'border-l-blue-600',
    priority: 1,
  },
};

export const INITIAL_INSTITUTIONAL_EVENTS: InstitutionalEvent[] = [
  // Septiembre 2026
  { id: 'crono-001', date: '2026-09-01', category: 'Académico', title: 'Inicio del Año Lectivo' },
  { id: 'crono-002', date: '2026-09-03', category: 'Académico', title: 'Conformación de Comisión de Abanderados' },
  { id: 'crono-003', date: '2026-09-04', category: 'Académico', title: 'Designación de directores/as de área: dentro de la primera semana' },
  { id: 'crono-004', date: '2026-09-04', category: 'Institucional', title: 'Reunión con representantes legales — inicio de año' },
  { id: 'crono-005', date: '2026-09-14', category: 'Académico', title: 'Elección de Abanderados y Escoltas' },
  { id: 'crono-006', date: '2026-09-15', category: 'Institucional', title: 'Entrega de planificaciones docentes' },
  { id: 'crono-007', date: '2026-09-21', category: 'Académico', title: 'Comités de Madres, Padres y Representantes' },
  { id: 'crono-008', date: '2026-09-21', category: 'Académico', title: 'Fin del plazo de impugnación de la nómina de abanderados' },
  { id: 'crono-009', date: '2026-09-21', category: 'Institucional', title: 'Minuto cívico — valores institucionales y normas de convivencia' },
  { id: 'crono-010', date: '2026-09-25', category: 'Académico', title: 'Proclamación de Abanderados y Escoltas' },
  { id: 'crono-011', date: '2026-09-25', category: 'Institucional', title: 'Proclamación y juramento a la bandera' },
  { id: 'crono-012', date: '2026-09-25', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },
  { id: 'crono-013', date: '2026-09-28', category: 'Académico', title: 'Máximo para respuesta de la Comisión a impugnaciones' },
  { id: 'crono-014', date: '2026-09-29', category: 'Académico', title: 'Junta de Curso 1 del Trimestre' },
  { id: 'crono-015', date: '2026-09-30', category: 'Académico', title: 'Comité Central de Representantes' },

  // Octubre 2026
  { id: 'crono-016', date: '2026-10-02', category: 'Académico', title: 'Proclamación de Abanderados y escoltas' },
  { id: 'crono-017', date: '2026-10-05', category: 'Académico', title: 'Fin del plazo para apelar ante la Dirección Distrital' },
  { id: 'crono-018', date: '2026-10-05', category: 'Institucional', title: 'Minuto cívico — Independencia de Guayaquil y símbolos patrios' },
  { id: 'crono-019', date: '2026-10-07', category: 'Académico', title: 'Orientación para la obtención de becas en la Uneatlantico' },
  { id: 'crono-020', date: '2026-10-09', category: 'Feriados', title: 'Independencia de Guayaquil' },
  { id: 'crono-021', date: '2026-10-13', category: 'Académico', title: 'Conformación de directivas estudiantiles de grado o curso' },
  { id: 'crono-022', date: '2026-10-13', category: 'Académico', title: 'Máximo para resolución motivada de la Dirección Distrital' },
  { id: 'crono-023', date: '2026-10-15', category: 'Académico', title: 'Capacitación del subcentro de Salud Chambo a estudiantes sobre cuidado oral y cepillado correcto 11:20' },
  { id: 'crono-024', date: '2026-10-21', category: 'Académico', title: 'Capacitación del subcentro de salud Chambo sobre los beneficios de la vacunación- Padres de familia: 11:20; Docentes: 12:00' },
  { id: 'crono-025', date: '2026-10-23', category: 'Institucional', title: 'Actividad institucional de integración y convivencia' },
  { id: 'crono-026', date: '2026-10-29', category: 'Académico', title: 'Junta de Curso 2 del Trimestre' },
  { id: 'crono-027', date: '2026-10-30', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },

  // Noviembre 2026
  { id: 'crono-028', date: '2026-11-02', category: 'Feriados', title: 'Día de Difuntos' },
  { id: 'crono-029', date: '2026-11-03', category: 'Feriados', title: 'Independencia de Cuenca' },
  { id: 'crono-030', date: '2026-11-04', category: 'Institucional', title: 'Minuto cívico — Día de los Difuntos, Independencia de Cuenca y fechas locales' },
  { id: 'crono-031', date: '2026-11-05', category: 'Académico', title: 'Visita Casa de Bienestar Municipio de Riobamba' },
  { id: 'crono-032', date: '2026-11-06', category: 'Académico', title: 'Visita Planta de Potabilización del Agua' },
  { id: 'crono-033', date: '2026-11-10', category: 'Académico', title: 'Revisión de Instrumentos · Trimestre 1' },
  { id: 'crono-034', date: '2026-11-10', category: 'Académico', title: 'Inauguración de los Juegos Intercolegiales' },
  { id: 'crono-035', date: '2026-11-11', category: 'Académico', title: 'Visita Planta de Potabilización del Agua' },
  { id: 'crono-036', date: '2026-11-16', category: 'Académico', title: 'Entrega de instrumentos de evaluación correspondiente al 1er Trimestre' },
  { id: 'crono-037', date: '2026-11-18', category: 'Académico', title: 'Reunión de Familias · Trimestre 1' },
  { id: 'crono-038', date: '2026-11-20', category: 'Académico', title: 'Feriado Nacional Día del Arte' },
  { id: 'crono-039', date: '2026-11-23', category: 'Institucional', title: 'Entrega y revisión de proyectos' },
  { id: 'crono-040', date: '2026-11-24', category: 'Académico', title: 'Capacitación del Subcentro de salud Chambo sobre prácticas de nutrición saludable - Padres de familia 11:20 Alumnos de escuela: 12:00' },
  { id: 'crono-041', date: '2026-11-25', category: 'Académico', title: 'Inicio de Valoración del Proyecto Interdisciplinar' },
  { id: 'crono-042', date: '2026-11-27', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },
  { id: 'crono-043', date: '2026-11-30', category: 'Académico', title: 'Examenes del 1er Trimestre.' },
  { id: 'crono-044', date: '2026-11-30', category: 'Institucional', title: 'Cierre académico del primer trimestre' },

  // Diciembre 2026
  { id: 'crono-045', date: '2026-12-01', category: 'Académico', title: 'Cierre del 1.º trimestre: 63 días laborales' },
  { id: 'crono-046', date: '2026-12-01', category: 'Académico', title: 'Fecha máxima para elección anual del Consejo Estudiantil' },
  { id: 'crono-047', date: '2026-12-01', category: 'Académico', title: 'Junta de Curso 3 del Trimestre' },
  { id: 'crono-048', date: '2026-12-02', category: 'Académico', title: 'Taller del Subcentro Salud Chambo a estudiantes - Salud sexual y reproductiva - 11:25' },
  { id: 'crono-049', date: '2026-12-04', category: 'Institucional', title: 'Campamento Andes College' },
  { id: 'crono-050', date: '2026-12-07', category: 'Institucional', title: 'Minuto cívico — Himno Nacional y Derechos Humanos' },
  { id: 'crono-051', date: '2026-12-08', category: 'Académico', title: 'Conformación o ratificación del Gobierno Escolar, una vez designados sus representantes' },
  { id: 'crono-052', date: '2026-12-14', category: 'Académico', title: 'Juntas de Curso' },
  { id: 'crono-053', date: '2026-12-16', category: 'Académico', title: 'Feria Académica de Ingles' },
  { id: 'crono-054', date: '2026-12-18', category: 'Institucional', title: 'Programa de Navidad Andes College' },
  { id: 'crono-055', date: '2026-12-23', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },
  { id: 'crono-056', date: '2026-12-25', category: 'Feriados', title: 'Navidad e inicio de vacaciones estudiantiles' },
  { id: 'crono-057', date: '2026-12-28', category: 'Feriados', title: 'Vacaciones de fin de año' },
  { id: 'crono-058', date: '2026-12-29', category: 'Feriados', title: 'Vacaciones de fin de año' },
  { id: 'crono-059', date: '2026-12-30', category: 'Feriados', title: 'Vacaciones de fin de año' },
  { id: 'crono-060', date: '2026-12-31', category: 'Feriados', title: 'Vacaciones de fin de año' },

  // Enero 2027
  { id: 'crono-061', date: '2027-01-01', category: 'Feriados', title: 'Año Nuevo y fin de vacaciones estudiantiles' },
  { id: 'crono-062', date: '2027-01-04', category: 'Institucional', title: 'Minuto cívico — Año Nuevo y valores humanos' },
  { id: 'crono-063', date: '2027-01-08', category: 'Académico', title: 'Junta de Curso 1 del Trimestre' },
  { id: 'crono-064', date: '2027-01-19', category: 'Académico', title: 'Capacitación del Subcentro de Salud Chambo a estudiantes de colegio sobre prácticas de nutrición saludable - 11:20 am' },
  { id: 'crono-065', date: '2027-01-29', category: 'Institucional', title: 'Actividad institucional de integración' },
  { id: 'crono-066', date: '2027-01-29', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },

  // Febrero 2027
  { id: 'crono-067', date: '2027-02-01', category: 'Institucional', title: 'Minuto cívico — identidad nacional, civismo y Oriente Ecuatoriano' },
  { id: 'crono-068', date: '2027-02-02', category: 'Académico', title: 'Charla del Subcentro de Salud Chambo sobre violencia de género - Estudiantes- 11:25' },
  { id: 'crono-069', date: '2027-02-03', category: 'Académico', title: 'Charla del Subcentro de Salud Chambo sobre violencia de género- Docentes: 11:25- Padres de familia 12:00' },
  { id: 'crono-070', date: '2027-02-08', category: 'Feriados', title: 'Carnaval' },
  { id: 'crono-071', date: '2027-02-09', category: 'Feriados', title: 'Carnaval' },
  { id: 'crono-072', date: '2027-02-11', category: 'Académico', title: 'Junta de Curso 2 del Trimestre' },
  { id: 'crono-073', date: '2027-02-22', category: 'Académico', title: 'Revisión de Instrumentos · Trimestre 2' },
  { id: 'crono-074', date: '2027-02-25', category: 'Académico', title: 'Actividad sobre Cultura de Paz - Evidencias enviar al Subcentro de Salud Chambo' },
  { id: 'crono-075', date: '2027-02-26', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },

  // Marzo 2027
  { id: 'crono-076', date: '2027-03-01', category: 'Institucional', title: 'Minuto cívico — Día Internacional de la Mujer, Árbol y Agua' },
  { id: 'crono-077', date: '2027-03-02', category: 'Académico', title: 'Reunión de Familias · Trimestre 2' },
  { id: 'crono-078', date: '2027-03-08', category: 'Institucional', title: 'Cierre académico del segundo trimestre' },
  { id: 'crono-079', date: '2027-03-09', category: 'Académico', title: 'Inicio de Valoración del Proyecto Interdisciplinar' },
  { id: 'crono-080', date: '2027-03-15', category: 'Académico', title: 'Cierre del 2.º período: 66 días laborales' },
  { id: 'crono-081', date: '2027-03-15', category: 'Académico', title: 'Junta de Curso 3 del Trimestre' },
  { id: 'crono-082', date: '2027-03-26', category: 'Académico', title: 'REPROGRAMAR — coincide con día no lectivo: Simulacro mensual frente a amenazas del Plan de Gestión de Riesgos' },
  { id: 'crono-083', date: '2027-03-26', category: 'Feriados', title: 'Viernes Santo' },

  // Abril 2027
  { id: 'crono-084', date: '2027-04-05', category: 'Institucional', title: 'Minuto cívico — salud, identidad y reconocimiento al docente' },
  { id: 'crono-085', date: '2027-04-09', category: 'Académico', title: 'Ejecución de un módulo anual del Programa Educando en Familia' },
  { id: 'crono-086', date: '2027-04-19', category: 'Académico', title: 'Fiesta de la Lectura: del 19 al 23 de abril de 2027' },
  { id: 'crono-087', date: '2027-04-19', category: 'Académico', title: 'Junta de Curso 1 del Trimestre' },
  { id: 'crono-088', date: '2027-04-21', category: 'Institucional', title: 'Conmemoración de la Independencia de Riobamba' },
  { id: 'crono-089', date: '2027-04-30', category: 'Feriados', title: 'Día del Trabajo (1 de mayo)' },
  { id: 'crono-090', date: '2027-04-30', category: 'Académico', title: 'REPROGRAMAR — coincide con día no lectivo: Simulacro mensual frente a amenazas del Plan de Gestión de Riesgos' },

  // Mayo 2027
  { id: 'crono-091', date: '2027-05-03', category: 'Institucional', title: 'Minuto cívico — Día del Trabajo, Día de la Madre y Batalla de Pichincha' },
  { id: 'crono-092', date: '2027-05-04', category: 'Académico', title: 'Charla del Subcentro de Salud Chambo sobre prevención de consumo de alcohol, tabaco y drogas - Padres de familia: 11:25- Estudiantes: 12:00' },
  { id: 'crono-093', date: '2027-05-21', category: 'Académico', title: 'Junta de Curso 2 del Trimestre' },
  { id: 'crono-094', date: '2027-05-24', category: 'Feriados', title: 'Batalla de Pichincha' },
  { id: 'crono-095', date: '2027-05-26', category: 'Académico', title: 'Revisión de Instrumentos · Trimestre 3' },
  { id: 'crono-096', date: '2027-05-28', category: 'Institucional', title: 'Actividad institucional de integración y convivencia' },
  { id: 'crono-097', date: '2027-05-28', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },

  // Junio 2027
  { id: 'crono-098', date: '2027-06-01', category: 'Institucional', title: 'Minuto cívico — Día del Niño, Medio Ambiente y derechos' },
  { id: 'crono-099', date: '2027-06-03', category: 'Académico', title: 'Reunión de Familias · Trimestre 3' },
  { id: 'crono-100', date: '2027-06-07', category: 'Institucional', title: 'Casa Abierta — preparación de proyectos y participación estudiantil' },
  { id: 'crono-101', date: '2027-06-08', category: 'Institucional', title: 'Casa Abierta — preparación de proyectos y participación estudiantil' },
  { id: 'crono-102', date: '2027-06-09', category: 'Institucional', title: 'Casa Abierta — preparación de proyectos y participación estudiantil' },
  { id: 'crono-103', date: '2027-06-10', category: 'Académico', title: 'Inicio de Valoración del Proyecto Interdisciplinar' },
  { id: 'crono-104', date: '2027-06-11', category: 'Académico', title: 'Conformación del Consejo Ejecutivo: dos semanas antes de finalizar el año lectivo' },
  { id: 'crono-105', date: '2027-06-17', category: 'Académico', title: 'Inicio de Recuperación / Supletorios' },
  { id: 'crono-106', date: '2027-06-21', category: 'Académico', title: 'Visita al huerto- Evidencias al Subcentro de Salud Chambo' },
  { id: 'crono-107', date: '2027-06-25', category: 'Académico', title: 'Fin del bloque oficial del 3.º período: 59 clases + 5 días de valoración + 7 días de recuperación (71 días)' },
  { id: 'crono-108', date: '2027-06-25', category: 'Académico', title: 'Junta de Curso 3 del Trimestre' },
  { id: 'crono-109', date: '2027-06-25', category: 'Académico', title: 'Simulacro de Gestión de Riesgos' },
  { id: 'crono-110', date: '2027-06-26', category: 'Cierres', title: 'Aplicación y calificación de evaluaciones supletorias' },
  { id: 'crono-111', date: '2027-06-27', category: 'Cierres', title: 'Aplicación y calificación de evaluaciones supletorias' },
  { id: 'crono-112', date: '2027-06-28', category: 'Cierres', title: 'Aplicación y calificación de evaluaciones supletorias' },
  { id: 'crono-113', date: '2027-06-28', category: 'Académico', title: 'Evaluaciones Supletorias' },
  { id: 'crono-114', date: '2027-06-29', category: 'Cierres', title: 'Aplicación y calificación de evaluaciones supletorias' },
  { id: 'crono-115', date: '2027-06-30', category: 'Cierres', title: 'Aplicación y calificación de evaluaciones supletorias' },

  // Julio 2027
  { id: 'crono-116', date: '2027-07-01', category: 'Cierres', title: 'Aplicación y calificación de evaluaciones supletorias' },
  { id: 'crono-117', date: '2027-07-02', category: 'Cierres', title: 'Aplicación y calificación de evaluaciones supletorias' },
  { id: 'crono-118', date: '2027-07-05', category: 'Académico', title: 'Juntas Docentes de Fin de Curso' },
  { id: 'crono-119', date: '2027-07-05', category: 'Cierres', title: 'Juntas de docentes de fin de curso' },
  { id: 'crono-120', date: '2027-07-06', category: 'Cierres', title: 'Juntas de docentes de fin de curso' },
  { id: 'crono-121', date: '2027-07-07', category: 'Cierres', title: 'Cierre y Carga de Notas' },
  { id: 'crono-122', date: '2027-07-07', category: 'Académico', title: 'Inicio de entrega de información de cierre y carga de notas' },
  { id: 'crono-123', date: '2027-07-08', category: 'Cierres', title: 'Cierre y Carga de Notas' },
  { id: 'crono-124', date: '2027-07-09', category: 'Cierres', title: 'Cierre y Carga de Notas' },
  { id: 'crono-125', date: '2027-07-10', category: 'Académico', title: 'Inicio de vacaciones docentes ininterrumpidas' },
  { id: 'crono-126', date: '2027-07-10', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-127', date: '2027-07-11', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-128', date: '2027-07-12', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-129', date: '2027-07-13', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-130', date: '2027-07-14', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-131', date: '2027-07-15', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-132', date: '2027-07-16', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-133', date: '2027-07-17', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-134', date: '2027-07-18', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-135', date: '2027-07-19', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-136', date: '2027-07-20', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-137', date: '2027-07-21', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-138', date: '2027-07-22', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-139', date: '2027-07-23', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-140', date: '2027-07-24', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-141', date: '2027-07-25', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-142', date: '2027-07-26', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-143', date: '2027-07-27', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-144', date: '2027-07-28', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-145', date: '2027-07-29', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-146', date: '2027-07-30', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
  { id: 'crono-147', date: '2027-07-31', category: 'Cierres', title: 'Vacaciones docentes ininterrumpidas' },
];

const STORAGE_KEY = 'khipuescolar_cronograma_v1';
const SYNC_CHANNEL_NAME = 'khipuescolar_cronograma_sync_v1';

export function loadInstitutionalEvents(): InstitutionalEvent[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_INSTITUTIONAL_EVENTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_INSTITUTIONAL_EVENTS;
    const valid = parsed.filter(
      (item): item is InstitutionalEvent =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.date === 'string' &&
        typeof item.title === 'string' &&
        SCHEDULE_CATEGORIES.includes(item.category)
    );
    return valid;
  } catch {
    return INITIAL_INSTITUTIONAL_EVENTS;
  }
}

export function saveInstitutionalEvents(events: InstitutionalEvent[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota or private mode failures
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.postMessage({ type: 'UPDATED', events });
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts
  }
  try {
    window.dispatchEvent(new CustomEvent('khipu_institutional_local_save', { detail: { storageKey: STORAGE_KEY } }));
  } catch {
    // Ignore event errors
  }
}

export function subscribeInstitutionalEvents(
  onUpdate: (events: InstitutionalEvent[]) => void
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      onUpdate(loadInstitutionalEvents());
    }
  };
  window.addEventListener('storage', handleStorage);

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (msg) => {
        if (msg.data?.type === 'UPDATED' && Array.isArray(msg.data.events)) {
          onUpdate(msg.data.events);
        }
      };
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (channel) {
      channel.close();
    }
  };
}

export function formatDateISO(year: number, monthZeroBased: number, day: number): string {
  const mm = String(monthZeroBased + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function formatMonthYearLabel(date: Date): string {
  const raw = date.toLocaleDateString('es-EC', {
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatSpanishDateLong(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const raw = dateObj.toLocaleDateString('es-EC', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}
