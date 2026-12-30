import { ALL_USER_ROLES, Course, TeacherProfile, UserRole } from '../types/education';

export interface ParsedTeacherCsvRow {
  rowNumber: number;
  cedula: string;
  fullName: string;
  title: string;
  specialty: string;
  roles: UserRole[];
  tutorCourseId?: string;
  tutorCourseLabel?: string;
  password: string;
  action: 'create' | 'update' | 'error';
  errors: string[];
}

export interface ParsedTeachersCsvResult {
  rows: ParsedTeacherCsvRow[];
  summary: {
    total: number;
    valid: number;
    toCreate: number;
    toUpdate: number;
    errors: number;
  };
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function parseCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): ',' | ';' {
  const semicolons = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  return semicolons > commas ? ';' : ',';
}

function mapRoleToken(token: string): UserRole | null {
  const norm = normalizeText(token);
  if (!norm) return null;
  if (norm === 'docente' || norm === 'profesor' || norm === 'profesora') return 'docente';
  if (norm === 'tutor' || norm === 'tutora' || norm === 'tutor de curso') return 'tutor';
  if (norm === 'rector' || norm === 'rectora' || norm === 'rectorado' || norm === 'directivo') {
    return 'rector';
  }
  if (norm === 'inspector' || norm === 'inspectora' || norm === 'inspeccion') return 'inspector';
  if (norm === 'dece' || norm === 'psicologo' || norm === 'consejeria') return 'dece';
  if (
    norm === 'coordinador' ||
    norm === 'coordinadora' ||
    norm === 'coordinacion' ||
    norm === 'coordinador academico'
  ) {
    return 'coordinador';
  }
  if (norm === 'secretaria' || norm === 'secretario') return 'secretaria';
  return ALL_USER_ROLES.includes(norm as (typeof ALL_USER_ROLES)[number])
    ? (norm as (typeof ALL_USER_ROLES)[number])
    : null;
}

export function generateTeachersCsvTemplate(courses: Course[]): string {
  const sampleCourse =
    courses.find((c) => c.shortName.includes('1.') && c.shortName.includes('BGU'))?.shortName ??
    courses[0]?.shortName ??
    '';

  const header = ['cedula', 'nombres', 'titulo', 'especialidad', 'roles', 'curso_tutor', 'clave'];
  const sampleRows = [
    [
      '0602914533',
      'Ing. Juan Montenegro',
      'Ingeniero en Sistemas',
      'Computación y Robótica',
      'coordinador;docente',
      '',
      '0602914533',
    ],
    [
      '1802091817',
      'Lic. Edison Geovanny Pérez',
      'Licenciado en Ciencias de la Educación',
      'Matemática y Física',
      'docente;tutor',
      sampleCourse,
      '1802091817',
    ],
    [
      '1714502219',
      'Mgs. Patricia Andrade',
      'Magíster en Gestión Educativa',
      'Emprendimiento y Gestión',
      'rector;docente',
      '',
      '1714502219',
    ],
    [
      '0912345678',
      'Lic. Carlos Mendoza',
      'Licenciado en Pedagogía',
      'Educación Física y Convivencia',
      'inspector;docente',
      '',
      '0912345678',
    ],
    [
      '1723456789',
      'Psc. Valeria Torres',
      'Psicóloga Educativa',
      'Psicología y Acompañamiento',
      'dece;docente',
      '',
      '1723456789',
    ],
    [
      '0604567890',
      'Tlga. Andrea Cevallos',
      'Tecnóloga en Administración Escolar',
      'Gestión Académica y Secretaría',
      'secretaria',
      '',
      '0604567890',
    ],
  ];

  const csvLines = [
    header.join(','),
    ...sampleRows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')),
  ];

  return `\uFEFF${csvLines.join('\r\n')}`;
}

export function parseTeachersCsv(
  rawText: string,
  courses: Course[],
  existingTeachers: TeacherProfile[]
): ParsedTeachersCsvResult {
  const cleanedText = rawText.replace(/^\uFEFF/, '').trim();
  const lines = cleanedText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    return {
      rows: [],
      summary: { total: 0, valid: 0, toCreate: 0, toUpdate: 0, errors: 0 },
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter).map(normalizeText);

  const findCol = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

  const colCedula = findCol(['cedula', 'ci', 'identificacion', 'dni']);
  const colName = findCol(['nombres', 'nombre', 'fullname', 'docente']);
  const colTitle = findCol(['titulo', 'title', 'grado']);
  const colSpec = findCol(['especialidad', 'specialty', 'area']);
  const colRoles = findCol(['roles', 'rol', 'cargo', 'perfil']);
  const colTutorCourse = findCol(['curso_tutor', 'cursotutor', 'tutor', 'curso']);
  const colPassword = findCol(['clave', 'password', 'contrasena']);

  const existingByCedula = new Map(existingTeachers.map((t) => [t.cedula, t]));
  const seenCedulas = new Set<string>();
  const rows: ParsedTeacherCsvRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i], delimiter);
    const getCell = (idx: number) => (idx >= 0 ? (cells[idx] ?? '').trim() : '');

    const rawCedula = getCell(colCedula).replace(/[\s\-]/g, '');
    const fullName = getCell(colName);
    const title = getCell(colTitle) || 'Docente Institucional';
    const specialty = getCell(colSpec) || 'Asignaturas Generales';
    const rawRoles = getCell(colRoles);
    const rawTutorCourse = getCell(colTutorCourse);
    const password = getCell(colPassword) || rawCedula;

    const errors: string[] = [];

    if (!/^\d{10}$/.test(rawCedula)) {
      errors.push('La cédula debe tener exactamente 10 dígitos numéricos.');
    } else if (seenCedulas.has(rawCedula)) {
      errors.push('Cédula duplicada dentro del archivo CSV.');
    }
    if (rawCedula) seenCedulas.add(rawCedula);

    if (fullName.length < 2) {
      errors.push('El nombre completo debe tener al menos 2 caracteres.');
    }

    const parsedRoles: UserRole[] = [];
    const unknownRoleTokens: string[] = [];
    if (rawRoles) {
      const tokens = rawRoles.split(/[;|/+]/).map((t) => t.trim()).filter(Boolean);
      for (const tok of tokens) {
        const mapped = mapRoleToken(tok);
        if (mapped) {
          if (!parsedRoles.includes(mapped)) parsedRoles.push(mapped);
        } else {
          unknownRoleTokens.push(tok);
        }
      }
    }
    if (unknownRoleTokens.length > 0) {
      errors.push(`Rol(es) no reconocido(s): ${unknownRoleTokens.join(', ')}.`);
    }
    if (parsedRoles.length === 0) {
      parsedRoles.push('docente');
    }

    let tutorCourseId: string | undefined;
    let tutorCourseLabel: string | undefined;
    if (rawTutorCourse) {
      const normTarget = normalizeText(rawTutorCourse);
      const matchedCourse = courses.find(
        (c) =>
          normalizeText(c.id) === normTarget ||
          normalizeText(c.shortName) === normTarget ||
          normalizeText(c.name) === normTarget
      );
      if (matchedCourse) {
        tutorCourseId = matchedCourse.id;
        tutorCourseLabel = matchedCourse.shortName;
        if (!parsedRoles.includes('tutor')) {
          parsedRoles.push('tutor');
        }
      } else {
        errors.push(`Curso de tutoría no encontrado: "${rawTutorCourse}".`);
      }
    }

    const isUpdate = /^\d{10}$/.test(rawCedula) && existingByCedula.has(rawCedula);
    const action: ParsedTeacherCsvRow['action'] =
      errors.length > 0 ? 'error' : isUpdate ? 'update' : 'create';

    rows.push({
      rowNumber: i + 1,
      cedula: rawCedula,
      fullName,
      title,
      specialty,
      roles: parsedRoles,
      tutorCourseId,
      tutorCourseLabel,
      password,
      action,
      errors,
    });
  }

  const validRows = rows.filter((r) => r.action !== 'error');
  return {
    rows,
    summary: {
      total: rows.length,
      valid: validRows.length,
      toCreate: validRows.filter((r) => r.action === 'create').length,
      toUpdate: validRows.filter((r) => r.action === 'update').length,
      errors: rows.filter((r) => r.action === 'error').length,
    },
  };
}
