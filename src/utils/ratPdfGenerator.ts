import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import {
  Course,
  EarlyAlertCase,
  EarlyAlertDigitalSignature,
  Student,
  Subject,
} from '../types/education';
import { DECISIONES_CATALOG } from '../data/earlyAlertCatalogs';
import { computeEarlyAlertFinalScore } from './evaluation';

const LETTERHEAD_PDF_URL = '/assets/aistudio/Hoja_membretada_Andes_College_77b2b9d4.pdf';

export interface GenerateRatPdfParams {
  alertCase: EarlyAlertCase;
  student?: Student;
  course?: Course;
  subject?: Subject;
  periodName: string;
  institutionName: string;
  academicYear: string;
  fallbackSigner?: {
    name: string;
    cedula: string;
    role: string;
  };
}

function toWinAnsi(raw: string | undefined | null): string {
  if (!raw) return '';
  const replaced = raw
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/[\u2022\u00b7]/g, '-')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/\t/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  // Strip non-WinAnsi glyphs so pdf-lib standard fonts never throw
  let out = '';
  for (let i = 0; i < replaced.length; i++) {
    const code = replaced.charCodeAt(i);
    if (code === 10 || (code >= 32 && code <= 255)) {
      out += replaced[i];
    } else {
      out += ' ';
    }
  }
  return out;
}

function wrapLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = toWinAnsi(text).trim();
  if (!safe) return ['-'];

  const paragraphs = safe.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        // Handle single very long word/hash
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines.length > 0 ? lines : ['-'];
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

function buildFallbackPreviewSignature(
  params: GenerateRatPdfParams
): EarlyAlertDigitalSignature {
  const now = new Date();
  const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const pad = (n: number) => String(n).padStart(2, '0');
  const dayOfWeek = days[now.getDay()] ?? 'Lunes';
  const date = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const iso = now.toISOString();
  const signerName = params.fallbackSigner?.name ?? params.alertCase.directorArea ?? 'Docente Responsable';
  const signerCedula = params.fallbackSigner?.cedula ?? '0602914533';
  const signerRole = params.fallbackSigner?.role ?? 'Docente';
  const code = `RAT-${params.alertCase.alertNumber.replace(/[^A-Za-z0-9]/g, '')}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

  return {
    signerName,
    signerCedula,
    signerRole,
    signedDayOfWeek: dayOfWeek,
    signedDate: date,
    signedTime: time,
    signedAtIso: iso,
    verificationCode: code,
    qrPayload: [
      'UE ANDES COLLEGE | ACTA RAT LEGAL',
      `FOLIO: ${params.alertCase.alertNumber}`,
      `EST: ${params.student?.fullName ?? params.alertCase.studentId}`,
      `ASIG: ${params.subject?.name ?? params.alertCase.subjectId}`,
      `FIRMA: ${signerName} (CI ${signerCedula})`,
      `CARGO: ${signerRole}`,
      `ACCION: ${dayOfWeek} ${date} ${time}`,
      `SELLO: ${code}`,
    ].join('\n'),
  };
}

export async function generateRatOfficialPdf(
  params: GenerateRatPdfParams
): Promise<{ fileName: string; signatureUsed: EarlyAlertDigitalSignature }> {
  const { alertCase, student, course, subject, periodName, institutionName, academicYear } = params;

  const letterheadRes = await fetch(LETTERHEAD_PDF_URL);
  if (!letterheadRes.ok) {
    throw new Error('No se pudo cargar la hoja membretada oficial de Andes College.');
  }
  const letterheadBytes = await letterheadRes.arrayBuffer();
  const templateDoc = await PDFDocument.load(letterheadBytes);
  const templatePage0 = templateDoc.getPages()[0];
  if (!templatePage0) {
    throw new Error('La plantilla de hoja membretada no contiene páginas válidas.');
  }

  const outDoc = await PDFDocument.create();
  const [letterheadEmbed] = await outDoc.embedPages([templatePage0]);
  const pageWidth = letterheadEmbed.width || 595.28;
  const pageHeight = letterheadEmbed.height || 841.89;

  const fontRegular = await outDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await outDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await outDoc.embedFont(StandardFonts.Courier);
  const fontMonoBold = await outDoc.embedFont(StandardFonts.CourierBold);

  const navy = rgb(0.08, 0.16, 0.34);
  const blue = rgb(0.11, 0.31, 0.68);
  const slate900 = rgb(0.06, 0.09, 0.16);
  const slate700 = rgb(0.24, 0.29, 0.37);
  const slate500 = rgb(0.42, 0.48, 0.55);
  const borderLight = rgb(0.82, 0.85, 0.90);
  const bgSoft = rgb(0.96, 0.97, 0.99);
  const bgBlueSoft = rgb(0.93, 0.96, 1.0);
  const white = rgb(1, 1, 1);

  // Safe inner bounds avoiding Andes College letterhead top banner & bottom contact bar
  const leftX = 46;
  const rightX = pageWidth - 46;
  const contentWidth = rightX - leftX;
  const topY = pageHeight - 120;
  const bottomY = 92;

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let cursorY = topY;

  const createNewPage = () => {
    page = outDoc.addPage([pageWidth, pageHeight]);
    page.drawPage(letterheadEmbed, {
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight,
    });
    pages.push(page);
    cursorY = topY;
  };

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < bottomY) {
      createNewPage();
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(26);
    page.drawRectangle({
      x: leftX,
      y: cursorY - 17,
      width: contentWidth,
      height: 17,
      color: navy,
    });
    page.drawText(toWinAnsi(title), {
      x: leftX + 7,
      y: cursorY - 12.5,
      size: 8.5,
      font: fontBold,
      color: white,
    });
    cursorY -= 21;
  };

  const drawKvGrid = (rows: Array<[string, string, string, string]>) => {
    const colW = contentWidth / 2;
    const labelW = 92;
    const valueW = colW - labelW - 10;
    const rowFontSize = 7.8;

    for (const [l1, v1, l2, v2] of rows) {
      const lines1 = wrapLines(v1, fontRegular, rowFontSize, valueW);
      const lines2 = wrapLines(v2, fontRegular, rowFontSize, valueW);
      const maxLines = Math.max(lines1.length, lines2.length, 1);
      const rowH = Math.max(17, maxLines * 10.5 + 7);
      ensureSpace(rowH + 2);

      page.drawRectangle({
        x: leftX,
        y: cursorY - rowH,
        width: colW,
        height: rowH,
        borderColor: borderLight,
        borderWidth: 0.7,
        color: white,
      });
      page.drawRectangle({
        x: leftX + colW,
        y: cursorY - rowH,
        width: colW,
        height: rowH,
        borderColor: borderLight,
        borderWidth: 0.7,
        color: white,
      });

      page.drawText(toWinAnsi(l1), {
        x: leftX + 5,
        y: cursorY - 11,
        size: 7.4,
        font: fontBold,
        color: slate700,
      });
      lines1.forEach((line, idx) => {
        page.drawText(line, {
          x: leftX + labelW,
          y: cursorY - 11 - idx * 10.5,
          size: rowFontSize,
          font: fontRegular,
          color: slate900,
        });
      });

      page.drawText(toWinAnsi(l2), {
        x: leftX + colW + 5,
        y: cursorY - 11,
        size: 7.4,
        font: fontBold,
        color: slate700,
      });
      lines2.forEach((line, idx) => {
        page.drawText(line, {
          x: leftX + colW + labelW,
          y: cursorY - 11 - idx * 10.5,
          size: rowFontSize,
          font: fontRegular,
          color: slate900,
        });
      });

      cursorY -= rowH;
    }
    cursorY -= 8;
  };

  createNewPage();

  // Document Header Banner
  page.drawRectangle({
    x: leftX,
    y: cursorY - 40,
    width: contentWidth,
    height: 40,
    color: bgBlueSoft,
    borderColor: blue,
    borderWidth: 1,
  });
  page.drawText(
    toWinAnsi('ACTA OFICIAL DE RUTA DE ALERTA TEMPRANA Y REFUERZO PEDAGOGICO (RAT)'),
    {
      x: leftX + 9,
      y: cursorY - 15,
      size: 10,
      font: fontBold,
      color: navy,
    }
  );
  page.drawText(
    toWinAnsi(
      `${institutionName} | Ano Lectivo ${academicYear} | Acuerdo Ministerial MINEDEC-2026-00082-A (Art. 10, 11-13 y 23-27)`
    ),
    {
      x: leftX + 9,
      y: cursorY - 29,
      size: 7.6,
      font: fontRegular,
      color: slate700,
    }
  );
  cursorY -= 48;

  // Section 1: General Data
  const momentText =
    alertCase.moment === 'formativa_continua'
      ? 'Momento 1: Durante trimestre (Formativa)'
      : 'Momento 2: Cierre / Evaluacion Sumativa';
  const originText =
    alertCase.evalOrigin === 'formativa'
      ? 'Formativa continua (tope 7,00)'
      : alertCase.evalOrigin === 'sumativa_directa'
        ? 'Mejora directa sumativa (tope 9,00)'
        : 'Sumativa con refuerzo (tope 7,00)';
  const calc = computeEarlyAlertFinalScore(
    alertCase.initialScore,
    alertCase.reinforcementScore,
    alertCase.evalOrigin
  );

  drawSectionHeading('1. DATOS GENERALES DEL EXPEDIENTE RAT');
  drawKvGrid([
    ['Folio RAT:', alertCase.alertNumber, 'Mes / Periodo:', `${alertCase.reportMonth} - ${periodName}`],
    ['Estudiante:', student?.fullName ?? alertCase.studentId, 'Curso:', course?.name ?? alertCase.courseId],
    ['Asignatura:', subject?.name ?? alertCase.subjectId, 'Insumo / Origen:', `${alertCase.activityTitle || 'General'} (${originText})`],
    ['Momento:', momentText, 'Necesidad NEE:', alertCase.nee === 'SI' ? 'SI (Ajustes DUA / PIAE)' : 'NO (Estandar)'],
    ['Representante:', alertCase.guardianNameCI || student?.guardianName || '-', 'Vigencia Refuerzo:', `${alertCase.startDate} al ${alertCase.endDate}`],
  ]);

  // Section 2: Scores & Legal Decision
  drawSectionHeading('2. REGISTRO DE CALIFICACIONES Y RESULTADO REGLAMENTARIO');
  const decisionObj = DECISIONES_CATALOG.find((d) => d.id === alertCase.decision);
  const finalStr = calc.finalScore !== null ? calc.finalScore.toFixed(2) : 'Pendiente';
  const reinfStr =
    alertCase.reinforcementScore !== null ? alertCase.reinforcementScore.toFixed(2) : 'Sin nota';

  ensureSpace(46);
  const scoreBoxW = contentWidth / 4;
  const scoreItems = [
    { label: 'NOTA INICIAL', val: `${alertCase.initialScore.toFixed(2)} / 10` },
    { label: 'NOTA REFUERZO', val: reinfStr === 'Sin nota' ? reinfStr : `${reinfStr} / 10` },
    { label: 'PROMEDIO TRUNCADO', val: finalStr === 'Pendiente' ? finalStr : `${finalStr} / 10` },
    { label: 'ESTADO LEGAL', val: calc.statusLabel },
  ];
  scoreItems.forEach((item, idx) => {
    const bx = leftX + idx * scoreBoxW;
    page.drawRectangle({
      x: bx,
      y: cursorY - 34,
      width: scoreBoxW,
      height: 34,
      color: idx === 2 ? bgBlueSoft : bgSoft,
      borderColor: borderLight,
      borderWidth: 0.7,
    });
    page.drawText(toWinAnsi(item.label), {
      x: bx + 6,
      y: cursorY - 11,
      size: 6.8,
      font: fontBold,
      color: slate500,
    });
    const valLines = wrapLines(item.val, fontBold, 8.2, scoreBoxW - 10);
    page.drawText(valLines[0] ?? item.val, {
      x: bx + 6,
      y: cursorY - 24,
      size: 8.2,
      font: fontBold,
      color: idx === 2 ? blue : slate900,
    });
  });
  cursorY -= 38;

  const mieeModeLabel =
    alertCase.mieeMode === 'promedio_insumo_tope_7'
      ? 'Opción B (MIEE): Promedio directo con el insumo afectado (tope 7,00)'
      : 'Opción A (MIEE): 5.º Insumo / Insumo adicional de refuerzo (nota inicial respaldada)';
  const syncText = alertCase.gradebookSyncSummary
    ? `Sincronización Libro de Notas: ${alertCase.gradebookSyncSummary}${
        alertCase.reportEmittedAt ? ` (${alertCase.reportEmittedAt})` : ''
      }`
    : 'Sincronización Libro de Notas: Pendiente de emisión oficial en Punto 5';
  const decisionText = `Modalidad MIEE: ${mieeModeLabel} | ${syncText} | Decisión Técnica: ${decisionObj?.label ?? alertCase.decision} | Observación en calificación: ${alertCase.obsNota || '-'} | Compromiso PPFF: ${alertCase.guardianAgreement || '-'}`;
  const decLines = wrapLines(decisionText, fontRegular, 7.6, contentWidth - 12);
  const decH = decLines.length * 10 + 10;
  ensureSpace(decH + 6);
  page.drawRectangle({
    x: leftX,
    y: cursorY - decH,
    width: contentWidth,
    height: decH,
    color: white,
    borderColor: borderLight,
    borderWidth: 0.7,
  });
  decLines.forEach((line, i) => {
    page.drawText(line, {
      x: leftX + 6,
      y: cursorY - 10 - i * 10,
      size: 7.6,
      font: fontRegular,
      color: slate700,
    });
  });
  cursorY -= decH + 8;

  // Section 3: Notification Audit Trail (Day of week, Date, Time)
  drawSectionHeading('3. REGISTRO DE NOTIFICACIONES AL ESTUDIANTE Y REPRESENTANTE (DIA, FECHA Y HORA)');
  const logs = alertCase.notificationLogs ?? [];
  if (logs.length === 0) {
    ensureSpace(28);
    page.drawRectangle({
      x: leftX,
      y: cursorY - 22,
      width: contentWidth,
      height: 22,
      color: bgSoft,
      borderColor: borderLight,
      borderWidth: 0.7,
    });
    page.drawText(
      toWinAnsi(
        `Sin eventos de notificacion fechados aun. Estado manual -> Estudiante: ${
          alertCase.notifStudent ? 'SI' : 'NO'
        } | Representante: ${alertCase.notifGuardian ? 'SI' : 'NO'} (${alertCase.ppffNotifFinal || 'Pendiente'}).`
      ),
      {
        x: leftX + 6,
        y: cursorY - 14,
        size: 7.5,
        font: fontRegular,
        color: slate700,
      }
    );
    cursorY -= 30;
  } else {
    // Table header
    ensureSpace(20);
    const cols = [98, 54, 130, 95, contentWidth - 377];
    const headers = ['DIA Y FECHA', 'HORA', 'DESTINATARIO', 'CANAL', 'DETALLE / RESPONSABLE'];
    let cx = leftX;
    page.drawRectangle({
      x: leftX,
      y: cursorY - 15,
      width: contentWidth,
      height: 15,
      color: bgSoft,
      borderColor: borderLight,
      borderWidth: 0.7,
    });
    headers.forEach((h, i) => {
      page.drawText(h, {
        x: cx + 4,
        y: cursorY - 10.5,
        size: 6.8,
        font: fontBold,
        color: slate700,
      });
      cx += cols[i];
    });
    cursorY -= 15;

    for (const log of logs.slice(0, 15)) {
      const c0 = `${log.dayOfWeek} ${log.date}`;
      const c1 = log.time;
      const c2 = log.recipientLabel;
      const c3 = log.channel;
      const c4 = `${log.detail} (${log.actorName})`;

      const l0 = wrapLines(c0, fontMono, 7.2, cols[0] - 8);
      const l2 = wrapLines(c2, fontRegular, 7.2, cols[2] - 8);
      const l3 = wrapLines(c3, fontRegular, 7.0, cols[3] - 8);
      const l4 = wrapLines(c4, fontRegular, 7.0, cols[4] - 8);
      const maxL = Math.max(l0.length, l2.length, l3.length, l4.length, 1);
      const rh = Math.max(16, maxL * 9.5 + 6);
      ensureSpace(rh + 2);

      let rx = leftX;
      [l0, [toWinAnsi(c1)], l2, l3, l4].forEach((cellLines, ci) => {
        page.drawRectangle({
          x: rx,
          y: cursorY - rh,
          width: cols[ci],
          height: rh,
          color: white,
          borderColor: borderLight,
          borderWidth: 0.6,
        });
        cellLines.forEach((line, li) => {
          page.drawText(line, {
            x: rx + 4,
            y: cursorY - 10 - li * 9.5,
            size: ci <= 1 ? 7.2 : 7.0,
            font: ci <= 1 ? fontMono : fontRegular,
            color: slate900,
          });
        });
        rx += cols[ci];
      });
      cursorY -= rh;
    }
    cursorY -= 8;
  }

  // Section 4: Plan de Destrezas & Attendance
  drawSectionHeading('4. PLAN DE DESTREZAS PRIORIZADAS (DUA) Y ASISTENCIA (5 JORNADAS)');
  const items = alertCase.planItems ?? [];
  if (items.length === 0) {
    ensureSpace(22);
    page.drawText('Sin destrezas registradas en el plan de refuerzo.', {
      x: leftX + 4,
      y: cursorY - 12,
      size: 7.5,
      font: fontRegular,
      color: slate700,
    });
    cursorY -= 18;
  } else {
    items.forEach((item, idx) => {
      const p1 = wrapLines(`#${idx + 1} Destreza: ${item.destreza}`, fontBold, 7.5, contentWidth - 12);
      const p2 = wrapLines(`Objetivo: ${item.objetivo}`, fontRegular, 7.3, contentWidth - 12);
      const p3 = wrapLines(
        `Modalidad: ${item.modalidad} | Atencion: ${item.tipoAtencion} | Duracion: ${item.duracion} | Estrategia: ${item.estrategia}`,
        fontRegular,
        7.3,
        contentWidth - 12
      );
      const p4 = wrapLines(
        `Actividad: ${item.actividad} | Evidencia: ${item.evidencia}`,
        fontRegular,
        7.3,
        contentWidth - 12
      );
      const totalLines = p1.length + p2.length + p3.length + p4.length;
      const boxH = totalLines * 9.8 + 12;
      ensureSpace(boxH + 4);

      page.drawRectangle({
        x: leftX,
        y: cursorY - boxH,
        width: contentWidth,
        height: boxH,
        color: idx % 2 === 0 ? white : bgSoft,
        borderColor: borderLight,
        borderWidth: 0.7,
      });

      let ty = cursorY - 11;
      for (const l of p1) {
        page.drawText(l, { x: leftX + 6, y: ty, size: 7.5, font: fontBold, color: navy });
        ty -= 9.8;
      }
      for (const l of [...p2, ...p3, ...p4]) {
        page.drawText(l, { x: leftX + 6, y: ty, size: 7.3, font: fontRegular, color: slate900 });
        ty -= 9.8;
      }
      cursorY -= boxH + 4;
    });
  }

  // Attendance strip
  const attendedCount = alertCase.attendanceDays.filter(Boolean).length;
  const attPct = Math.round((attendedCount / 5) * 100);
  const daysSummary = [0, 1, 2, 3, 4]
    .map((d) => `Dia ${d + 1}: ${alertCase.attendanceDays[d] ? 'ASISTIO' : 'PENDIENTE'}`)
    .join(' | ');
  const attLines = wrapLines(
    `Asistencia al Refuerzo: ${attendedCount}/5 sesiones (${attPct}%) -> ${daysSummary}. Obs: ${alertCase.attendanceNote || 'Sin observaciones.'}`,
    fontRegular,
    7.5,
    contentWidth - 12
  );
  const attH = attLines.length * 10 + 10;
  ensureSpace(attH + 8);
  page.drawRectangle({
    x: leftX,
    y: cursorY - attH,
    width: contentWidth,
    height: attH,
    color: bgBlueSoft,
    borderColor: borderLight,
    borderWidth: 0.7,
  });
  attLines.forEach((line, i) => {
    page.drawText(line, {
      x: leftX + 6,
      y: cursorY - 10 - i * 10,
      size: 7.5,
      font: fontRegular,
      color: slate900,
    });
  });
  cursorY -= attH + 8;

  // Section 5: Results & Consolidated Report
  drawSectionHeading('5. RESULTADOS DE MEJORA E INFORME MENSUAL CONSOLIDADO');
  const mieeSection5Label =
    alertCase.mieeMode === 'promedio_insumo_tope_7'
      ? 'Opción B: Promedio directo con insumo afectado (tope 7,00)'
      : 'Opción A: 5.º insumo / insumo adicional de refuerzo (nota inicial respaldada)';
  const resultsText = [
    `Modalidad MIEE aplicada: ${mieeSection5Label}`,
    `Sincronización automática en Libro de Notas: ${
      alertCase.gradebookSyncSummary || 'Pendiente de emisión oficial en Punto 5'
    }`,
    `Fecha/hora de emisión del informe: ${
      alertCase.reportEmittedAt || 'Borrador previo a emisión'
    }`,
    `Logro observado: ${alertCase.logro || '-'}`,
    `Dificultad identificada: ${alertCase.dificultad || '-'}`,
    `Sugerencia pedagógica y familiar: ${alertCase.sugerencia || '-'}`,
    '',
    alertCase.consolidatedReport || 'Sin informe mensual redactado.',
  ].join('\n');
  const repLines = wrapLines(resultsText, fontRegular, 7.5, contentWidth - 12);
  const repH = repLines.length * 10 + 12;
  ensureSpace(Math.min(repH + 8, 220));
  // Split long reports smoothly across pages if needed
  let idxRep = 0;
  while (idxRep < repLines.length) {
    const availH = cursorY - bottomY - 16;
    const maxChunkLines = Math.max(3, Math.floor((availH - 12) / 10));
    const chunk = repLines.slice(idxRep, idxRep + maxChunkLines);
    const chunkH = chunk.length * 10 + 12;
    page.drawRectangle({
      x: leftX,
      y: cursorY - chunkH,
      width: contentWidth,
      height: chunkH,
      color: white,
      borderColor: borderLight,
      borderWidth: 0.7,
    });
    chunk.forEach((line, li) => {
      page.drawText(line, {
        x: leftX + 6,
        y: cursorY - 11 - li * 10,
        size: 7.5,
        font: fontRegular,
        color: slate900,
      });
    });
    cursorY -= chunkH + 8;
    idxRep += maxChunkLines;
    if (idxRep < repLines.length) {
      createNewPage();
    }
  }

  // Section 6: Legal Digital Signature with QR + OCR Stamp (Zero Signature Images)
  const signatureUsed = alertCase.digitalSignature ?? buildFallbackPreviewSignature(params);
  const sigStatusTag = alertCase.digitalSignature
    ? 'DOCUMENTO FIRMADO ELECTRONICAMENTE'
    : 'SELLO DE VERIFICACION GENERADO AL EXPORTAR ACTA';

  drawSectionHeading('6. FIRMA DIGITAL VERIFICABLE CON CODIGO QR Y SELLO OCR (SIN IMAGEN MANUSCRITA)');
  const blockH = 128;
  ensureSpace(blockH + 46);

  page.drawRectangle({
    x: leftX,
    y: cursorY - blockH,
    width: contentWidth,
    height: blockH,
    color: bgSoft,
    borderColor: navy,
    borderWidth: 1,
  });

  const qrDataUrl = await QRCode.toDataURL(signatureUsed.qrPayload, {
    width: 240,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  const qrPng = await outDoc.embedPng(dataUrlToUint8Array(qrDataUrl));
  const qrSize = 98;
  page.drawRectangle({
    x: leftX + 10,
    y: cursorY - 112,
    width: qrSize + 4,
    height: qrSize + 4,
    color: white,
    borderColor: borderLight,
    borderWidth: 0.7,
  });
  page.drawImage(qrPng, {
    x: leftX + 12,
    y: cursorY - 110,
    width: qrSize,
    height: qrSize,
  });
  page.drawText('ESCANEAR QR VERIFICACION', {
    x: leftX + 11,
    y: cursorY - 122,
    size: 6.2,
    font: fontMonoBold,
    color: slate700,
  });

  // OCR Monospace Legal Block next to QR
  const ocrX = leftX + qrSize + 24;
  const ocrLines = [
    `${sigStatusTag} | VALIDACION OCR OFICIAL`,
    `FOLIO: ${alertCase.alertNumber} | SELLO: ${signatureUsed.verificationCode}`,
    `FIRMANTE: ${signatureUsed.signerName.toUpperCase()}`,
    `CEDULA / ID: ${signatureUsed.signerCedula} | CARGO: ${signatureUsed.signerRole.toUpperCase()}`,
    `DIA ACCION: ${signatureUsed.signedDayOfWeek.toUpperCase()} | FECHA: ${signatureUsed.signedDate} | HORA: ${signatureUsed.signedTime}`,
    `ISO-8601 UTC: ${signatureUsed.signedAtIso}`,
    `NORMA: ACUERDO MINISTERIAL MINEDEC-2026-00082-A (SIN FIRMA GRAFICA)`,
  ];

  let ocrY = cursorY - 17;
  ocrLines.forEach((line, idx) => {
    const wrapped = wrapLines(line, idx === 0 ? fontMonoBold : fontMono, idx === 0 ? 7.6 : 7.4, pageWidth - 46 - ocrX - 8);
    wrapped.forEach((wl) => {
      page.drawText(wl, {
        x: ocrX,
        y: ocrY,
        size: idx === 0 ? 7.6 : 7.3,
        font: idx === 0 || idx === 4 ? fontMonoBold : fontMono,
        color: idx === 0 ? blue : slate900,
      });
      ocrY -= 12.2;
    });
  });
  cursorY -= blockH + 8;

  // 3-party institutional endorsement metadata (text-only, no graphic signatures)
  const thirdW = contentWidth / 3;
  const parties = [
    { role: 'RESPONSABLE DECE / TUTOR', name: alertCase.deceResponsible || 'DECE Institucional' },
    { role: 'DIRECTOR(A) DE AREA / COORD.', name: alertCase.directorArea || 'Coordinacion Academica' },
    { role: 'AUTORIDAD / VICERRECTORADO', name: alertCase.authorityName || 'Vicerrectorado Academico' },
  ];
  ensureSpace(34);
  parties.forEach((party, idx) => {
    const px = leftX + idx * thirdW;
    page.drawRectangle({
      x: px,
      y: cursorY - 30,
      width: thirdW,
      height: 30,
      color: white,
      borderColor: borderLight,
      borderWidth: 0.7,
    });
    page.drawText(toWinAnsi(party.role), {
      x: px + 6,
      y: cursorY - 10,
      size: 6.4,
      font: fontBold,
      color: slate500,
    });
    const nm = wrapLines(party.name, fontRegular, 7.6, thirdW - 12);
    page.drawText(nm[0] ?? party.name, {
      x: px + 6,
      y: cursorY - 22,
      size: 7.6,
      font: fontRegular,
      color: slate900,
    });
  });

  // Page footer stamp above letterhead bottom contact line
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    p.drawText(
      toWinAnsi(
        `Pagina ${idx + 1} de ${totalPages} | Expediente ${alertCase.alertNumber} | Verificacion OCR: ${signatureUsed.verificationCode}`
      ),
      {
        x: leftX,
        y: 80,
        size: 6.8,
        font: fontMono,
        color: slate500,
      }
    );
  });

  const pdfBytes = await outDoc.save();
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
  const slug = (student?.fullName ?? alertCase.studentId)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const fileName = `Acta_${alertCase.alertNumber}_${slug || 'estudiante'}.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return { fileName, signatureUsed };
}
