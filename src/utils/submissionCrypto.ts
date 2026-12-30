import LZString from 'lz-string';
import * as XLSX from 'xlsx';
import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';

export interface StudentSubmissionAttachmentMeta {
  fileName: string;
  mimeType: string;
  originalSizeBytes: number;
  finalSizeBytes: number;
  kind: 'image' | 'pdf' | 'txt';
  dataUrl: string;
}

export interface StudentSubmissionEvidencePayload {
  version: 1;
  activityId: string;
  activityTitle: string;
  subjectName: string;
  studentId: string;
  studentName: string;
  submittedAtIso: string;
  writtenResponse: string;
  externalUrl: string;
  attachment?: StudentSubmissionAttachmentMeta | null;
}

export interface SubmissionExportRow {
  studentCode: string;
  studentName: string;
  submitted: boolean;
  score: number | null;
  maxScore: number;
  payload: StudentSubmissionEvidencePayload | null;
}

export interface SubmissionExportMeta {
  institutionName: string;
  courseName: string;
  subjectName: string;
  activityTitle: string;
  dueDate: string;
  maxScore: number;
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB hard gate
const MAX_COMPRESSED_IMAGE_BYTES = 150 * 1024; // 150 KB target for canvas compression
const MAX_NON_IMAGE_BYTES = 240 * 1024; // Safe ceiling for uncompressed PDF/TXT inside Firestore doc
const ENVELOPE_PREFIX = 'KHIPU_EVIDENCE_V1';
const KDF_CONTEXT = 'khipuescolar-andes-college-evidence-v1';

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateExternalSubmissionUrl(rawUrl: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { valid: true, normalized: '' };

  const candidate =
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && trimmed.includes('.')
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalized: '',
        error: 'Solo se permiten enlaces seguros http:// o https://.',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: '',
      error: 'Ingresa un enlace válido (ej. https://drive.google.com/...).',
    };
  }
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((b64.length * 3) / 4);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

function compressImageOnCanvas(file: File): Promise<{ dataUrl: string; finalBytes: number; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('El navegador no pudo inicializar el lienzo de compresión.'));
          return;
        }

        const attempts: Array<{ maxDim: number; quality: number; mime: string }> = [
          { maxDim: 1280, quality: 0.75, mime: 'image/jpeg' },
          { maxDim: 1280, quality: 0.65, mime: 'image/jpeg' },
          { maxDim: 1024, quality: 0.6, mime: 'image/jpeg' },
          { maxDim: 860, quality: 0.52, mime: 'image/jpeg' },
          { maxDim: 720, quality: 0.45, mime: 'image/jpeg' },
        ];

        let bestDataUrl = '';
        let bestBytes = Number.POSITIVE_INFINITY;
        let bestMime = 'image/jpeg';

        for (const step of attempts) {
          const scale = Math.min(1, step.maxDim / Math.max(img.width, img.height, 1));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          canvas.width = targetW;
          canvas.height = targetH;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const candidateUrl = canvas.toDataURL(step.mime, step.quality);
          const candidateBytes = estimateDataUrlBytes(candidateUrl);
          if (candidateBytes < bestBytes) {
            bestDataUrl = candidateUrl;
            bestBytes = candidateBytes;
            bestMime = step.mime;
          }
          if (candidateBytes <= MAX_COMPRESSED_IMAGE_BYTES) {
            resolve({ dataUrl: candidateUrl, finalBytes: candidateBytes, mimeType: step.mime });
            return;
          }
        }

        resolve({ dataUrl: bestDataUrl, finalBytes: bestBytes, mimeType: bestMime });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Error al comprimir la imagen.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo procesar la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

export async function processSubmissionFile(
  file: File
): Promise<StudentSubmissionAttachmentMeta> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      'El archivo supera los 2 MB. Sube una foto más ligera o pega el enlace de Google Drive'
    );
  }

  const lowerName = file.name.toLowerCase();
  const isImage =
    file.type.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|gif|bmp|heic|heif)$/i.test(lowerName);
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  const isTxt = file.type.startsWith('text/') || lowerName.endsWith('.txt');

  if (!isImage && !isPdf && !isTxt) {
    throw new Error('Formato no compatible. Sube una imagen, archivo PDF o texto (.txt).');
  }

  if (isImage) {
    const compressed = await compressImageOnCanvas(file);
    return {
      fileName: file.name,
      mimeType: compressed.mimeType,
      originalSizeBytes: file.size,
      finalSizeBytes: compressed.finalBytes,
      kind: 'image',
      dataUrl: compressed.dataUrl,
    };
  }

  if (file.size > MAX_NON_IMAGE_BYTES) {
    throw new Error(
      'El documento PDF/TXT supera los 240 KB para guardado directo. Sube el archivo a Google Drive y pega el enlace arriba.'
    );
  }

  const dataUrl = await readFileAsDataUrl(file);
  return {
    fileName: file.name,
    mimeType: file.type || (isPdf ? 'application/pdf' : 'text/plain'),
    originalSizeBytes: file.size,
    finalSizeBytes: estimateDataUrlBytes(dataUrl),
    kind: isPdf ? 'pdf' : 'txt',
    dataUrl,
  };
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveSubmissionAesKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const seedDigest = await window.crypto.subtle.digest(
    'SHA-256',
    enc.encode(KDF_CONTEXT)
  );
  return window.crypto.subtle.importKey(
    'raw',
    seedDigest,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSubmissionEvidenceTxt(
  payload: StudentSubmissionEvidencePayload
): Promise<string> {
  const json = JSON.stringify(payload);
  const compressed = LZString.compressToBase64(json);

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const key = await deriveSubmissionAesKey();
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(compressed);
    const cipherBuf = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoded
    );
    return `${ENVELOPE_PREFIX}.${uint8ToBase64(iv)}.${uint8ToBase64(new Uint8Array(cipherBuf))}`;
  }

  return `${ENVELOPE_PREFIX}.PLAIN.${compressed}`;
}

export async function decryptSubmissionEvidenceTxt(
  encryptedTxt: string | undefined | null
): Promise<StudentSubmissionEvidencePayload | null> {
  if (!encryptedTxt || typeof encryptedTxt !== 'string') return null;
  const trimmed = encryptedTxt.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.startsWith('{')) {
      return JSON.parse(trimmed) as StudentSubmissionEvidencePayload;
    }

    const parts = trimmed.split('.');
    if (parts.length !== 3 || parts[0] !== ENVELOPE_PREFIX) {
      return null;
    }

    const [, ivPart, dataPart] = parts;
    let decompressedJson: string | null = null;

    if (ivPart === 'PLAIN') {
      decompressedJson = LZString.decompressFromBase64(dataPart);
    } else if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const key = await deriveSubmissionAesKey();
      const ivBytes = base64ToUint8(ivPart);
      const cipherBytes = base64ToUint8(dataPart);
      const plainBuf = await window.crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: new Uint8Array(ivBytes).buffer as ArrayBuffer,
        },
        key,
        new Uint8Array(cipherBytes).buffer as ArrayBuffer
      );
      const compressed = new TextDecoder().decode(plainBuf);
      decompressedJson = LZString.decompressFromBase64(compressed);
    }

    if (!decompressedJson) return null;
    return JSON.parse(decompressedJson) as StudentSubmissionEvidencePayload;
  } catch {
    return null;
  }
}

export function downloadEncryptedTxtFile(encryptedTxt: string, fileName: string): void {
  const blob = new Blob([encryptedTxt], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.txt') ? fileName : `${fileName}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadSubmissionExcel(
  rows: SubmissionExportRow[],
  meta: SubmissionExportMeta,
  fileName: string
): void {
  const sheetRows = rows.map((row, idx) => ({
    '#': idx + 1,
    Código: row.studentCode,
    Estudiante: row.studentName,
    Curso: meta.courseName,
    Asignatura: meta.subjectName,
    Actividad: meta.activityTitle,
    Estado: row.submitted ? 'Entregada' : 'Pendiente',
    'Fecha/Hora Entrega': row.payload?.submittedAtIso
      ? new Date(row.payload.submittedAtIso).toLocaleString('es-EC')
      : '—',
    'Respuesta / Reflexión': row.payload?.writtenResponse || '—',
    'Enlace Externo': row.payload?.externalUrl || '—',
    'Archivo Adjunto': row.payload?.attachment
      ? `${row.payload.attachment.fileName} (${formatBytesCompact(row.payload.attachment.finalSizeBytes)})`
      : 'Sin adjunto',
    Calificación:
      row.score !== null && row.score !== undefined
        ? `${row.score.toFixed(2)} / ${row.maxScore}`
        : 'Por calificar',
  }));

  const worksheet = XLSX.utils.json_to_sheet(sheetRows);
  worksheet['!cols'] = [
    { wch: 4 },
    { wch: 12 },
    { wch: 28 },
    { wch: 16 },
    { wch: 22 },
    { wch: 28 },
    { wch: 12 },
    { wch: 20 },
    { wch: 46 },
    { wch: 34 },
    { wch: 24 },
    { wch: 14 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Entregas');
  XLSX.writeFile(
    workbook,
    fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`
  );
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

function wrapPdfLines(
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
        if (current) lines.push(current);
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

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  return base64ToUint8(base64);
}

export async function downloadSubmissionPdf(
  rows: SubmissionExportRow[],
  meta: SubmissionExportMeta,
  fileName: string
): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 20) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawTextLine = (
    text: string,
    opts: { bold?: boolean; size?: number; color?: ReturnType<typeof rgb>; indent?: number } = {}
  ) => {
    const font = opts.bold ? fontBold : fontRegular;
    const size = opts.size ?? 10;
    const indent = opts.indent ?? 0;
    const lines = wrapPdfLines(text, font, size, contentWidth - indent);
    for (const line of lines) {
      ensureSpace(size + 5);
      page.drawText(line, {
        x: margin + indent,
        y,
        size,
        font,
        color: opts.color ?? rgb(0.12, 0.16, 0.23),
      });
      y -= size + 4;
    }
  };

  // Document Header
  drawTextLine(meta.institutionName || 'Unidad Educativa Andes College', {
    bold: true,
    size: 14,
    color: rgb(0.06, 0.09, 0.16),
  });
  drawTextLine('Reporte de Evidencia de Entrega Estudiantil', {
    bold: true,
    size: 11,
    color: rgb(0.11, 0.31, 0.85),
  });
  y -= 4;
  drawTextLine(
    `Curso: ${meta.courseName}   |   Asignatura: ${meta.subjectName}   |   Fecha limite: ${meta.dueDate}`,
    { size: 9, color: rgb(0.35, 0.4, 0.48) }
  );
  drawTextLine(`Actividad: ${meta.activityTitle}`, {
    bold: true,
    size: 10.5,
  });
  y -= 8;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    ensureSpace(90);

    page.drawLine({
      start: { x: margin, y: y + 6 },
      end: { x: pageWidth - margin, y: y + 6 },
      thickness: 0.8,
      color: rgb(0.84, 0.87, 0.91),
    });
    y -= 6;

    const scoreLabel =
      row.score !== null && row.score !== undefined
        ? `${row.score.toFixed(2)} / ${row.maxScore}`
        : 'Sin calificacion';
    const statusLabel = row.submitted ? 'Entregada' : 'Pendiente';

    drawTextLine(`${i + 1}. ${row.studentName} (${row.studentCode})`, {
      bold: true,
      size: 10.5,
      color: rgb(0.06, 0.09, 0.16),
    });
    drawTextLine(
      `Estado: ${statusLabel}   |   Calificacion: ${scoreLabel}${
        row.payload?.submittedAtIso
          ? `   |   Enviado: ${new Date(row.payload.submittedAtIso).toLocaleString('es-EC')}`
          : ''
      }`,
      { size: 8.8, color: rgb(0.32, 0.38, 0.46), indent: 8 }
    );

    if (row.payload) {
      if (row.payload.writtenResponse.trim()) {
        drawTextLine('Respuesta / Reflexion escrita:', {
          bold: true,
          size: 9,
          indent: 8,
        });
        drawTextLine(row.payload.writtenResponse, {
          size: 9.2,
          indent: 14,
        });
      }

      if (row.payload.externalUrl.trim()) {
        drawTextLine(`Enlace externo: ${row.payload.externalUrl}`, {
          size: 9,
          color: rgb(0.11, 0.31, 0.85),
          indent: 8,
        });
      }

      if (row.payload.attachment) {
        const att = row.payload.attachment;
        drawTextLine(
          `Adjunto: ${att.fileName} (${formatBytesCompact(att.finalSizeBytes)})`,
          { size: 9, color: rgb(0.05, 0.45, 0.28), indent: 8 }
        );

        if (att.kind === 'image' && att.dataUrl.startsWith('data:image/')) {
          try {
            const imgBytes = dataUrlToBytes(att.dataUrl);
            const embedded = att.dataUrl.startsWith('data:image/png')
              ? await pdfDoc.embedPng(imgBytes)
              : await pdfDoc.embedJpg(imgBytes);
            const maxImgW = Math.min(340, contentWidth - 20);
            const maxImgH = 220;
            const scale = Math.min(maxImgW / embedded.width, maxImgH / embedded.height, 1);
            const drawW = embedded.width * scale;
            const drawH = embedded.height * scale;
            ensureSpace(drawH + 16);
            page.drawImage(embedded, {
              x: margin + 12,
              y: y - drawH,
              width: drawW,
              height: drawH,
            });
            y -= drawH + 12;
          } catch {
            drawTextLine('(Vista previa de imagen disponible en el panel web)', {
              size: 8.5,
              color: rgb(0.45, 0.5, 0.55),
              indent: 12,
            });
          }
        }
      }
    }

    y -= 6;
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([new Uint8Array(pdfBytes).buffer as ArrayBuffer], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadSubmissionWordDoc(
  rows: SubmissionExportRow[],
  meta: SubmissionExportMeta,
  fileName: string
): void {
  const sectionsHtml = rows
    .map((row, idx) => {
      const scoreText =
        row.score !== null && row.score !== undefined
          ? `${row.score.toFixed(2)} / ${row.maxScore}`
          : 'Por calificar';
      const submittedAt = row.payload?.submittedAtIso
        ? escapeHtml(new Date(row.payload.submittedAtIso).toLocaleString('es-EC'))
        : '—';
      const writtenHtml = row.payload?.writtenResponse
        ? `<p><strong>Respuesta / Reflexi&oacute;n:</strong><br/>${escapeHtml(row.payload.writtenResponse).replace(/\n/g, '<br/>')}</p>`
        : '';

      const safeUrl = validateExternalSubmissionUrl(row.payload?.externalUrl || '');
      const urlHtml =
        safeUrl.valid && safeUrl.normalized
          ? `<p><strong>Enlace externo:</strong> <a href="${escapeHtml(safeUrl.normalized)}">${escapeHtml(safeUrl.normalized)}</a></p>`
          : '';

      let attHtml = '';
      const att = row.payload?.attachment;
      if (att) {
        attHtml = `<p><strong>Archivo adjunto:</strong> ${escapeHtml(att.fileName)} (${escapeHtml(formatBytesCompact(att.finalSizeBytes))})</p>`;
        if (
          att.kind === 'image' &&
          /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(att.dataUrl)
        ) {
          attHtml += `<p><img src="${att.dataUrl}" style="max-width:420px; max-height:320px; border:1px solid #cbd5e1;" /></p>`;
        }
      }

      return `
        <div style="border:1px solid #cbd5e1; padding:12px; margin-bottom:14px;">
          <h3 style="margin:0 0 6px 0; font-size:13pt; color:#0f172a;">${idx + 1}. ${escapeHtml(row.studentName)} (${escapeHtml(row.studentCode)})</h3>
          <p style="margin:0 0 8px 0; font-size:10pt; color:#475569;">
            <strong>Estado:</strong> ${row.submitted ? 'Entregada' : 'Pendiente'} &nbsp;|&nbsp;
            <strong>Calificaci&oacute;n:</strong> ${escapeHtml(scoreText)} &nbsp;|&nbsp;
            <strong>Fecha:</strong> ${submittedAt}
          </p>
          ${writtenHtml}
          ${urlHtml}
          ${attHtml}
        </div>
      `;
    })
    .join('\n');

  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(meta.activityTitle)}</title>
</head>
<body style="font-family: Calibri, Arial, sans-serif; color:#0f172a; font-size:11pt;">
  <h1 style="margin-bottom:4px; font-size:16pt;">${escapeHtml(meta.institutionName)}</h1>
  <h2 style="margin-top:0; color:#1d4ed8; font-size:13pt;">Reporte de Evidencias - ${escapeHtml(meta.activityTitle)}</h2>
  <p style="color:#475569; font-size:10pt;">
    <strong>Curso:</strong> ${escapeHtml(meta.courseName)} &nbsp;|&nbsp;
    <strong>Asignatura:</strong> ${escapeHtml(meta.subjectName)} &nbsp;|&nbsp;
    <strong>Fecha l&iacute;mite:</strong> ${escapeHtml(meta.dueDate)}
  </p>
  <hr />
  ${sectionsHtml}
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.doc') ? fileName : `${fileName}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}
