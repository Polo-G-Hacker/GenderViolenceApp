/**
 * Turns the monthly report into a file and opens the phone's share window,
 * where the admin can save it or send it.
 * "Excel" makes a .csv file: Excel and Google Sheets open it, and it needs no extra package.
 */
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export type ReportFile = {
  /** e.g. "December 2026" */
  month: string;
  /** e.g. "Douala" or "All areas" */
  area: string;
  lines: { section: string; value: string }[];
};

export async function shareReport(report: ReportFile, format: 'PDF' | 'Excel') {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  if (format === 'PDF') {
    // Expo Go may not read the file that expo-print saves, so we take the PDF's content
    // (base64) and write it to the app's own cache folder, which can be shared.
    const { base64 } = await Print.printToFileAsync({ html: toHtml(report), base64: true });
    if (!base64) {
      throw new Error('The PDF is empty.');
    }
    const pdf = emptyFile(report, 'pdf');
    await pdf.write(base64, { encoding: 'base64' });
    await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    return;
  }
  const file = emptyFile(report, 'csv');
  await file.write(toCsv(report));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  });
}

/** e.g. "safevoice-report-december-2026-all-areas.pdf". Replaces an older file with the same name. */
function emptyFile({ month, area }: ReportFile, extension: 'pdf' | 'csv') {
  const name = `safevoice-report-${month}-${area}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  const file = new File(Paths.cache, `${name}.${extension}`);
  file.create({ overwrite: true });
  return file;
}

export function toCsv({ month, area, lines }: ReportFile) {
  const rows = [
    ['SafeVoice monthly report', month],
    ['Area', area],
    [],
    ['Section', 'Result'],
    ...lines.map((line) => [line.section, line.value]),
  ];
  // \uFEFF tells Excel that the file has accents, so "Yaoundé" is shown correctly
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/** The ' stops Excel from running a text that starts like a formula (=, +, -, @). */
function csvCell(text: string) {
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toHtml({ month, area, lines }: ReportFile) {
  const rows = lines
    .map((line) => `<tr><td>${escapeHtml(line.section)}</td><td>${escapeHtml(line.value)}</td></tr>`)
    .join('');
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: sans-serif; padding: 32px; color: #222222; }
      h1 { color: #C62828; font-size: 24px; margin-bottom: 4px; }
      table { width: 100%; border-collapse: collapse; margin-top: 24px; }
      th, td { text-align: left; padding: 10px; border-bottom: 1px solid #DDDDDD; }
    </style>
  </head>
  <body>
    <h1>SafeVoice monthly report</h1>
    <p>${escapeHtml(month)} · ${escapeHtml(area)}</p>
    <table><tr><th>Section</th><th>Result</th></tr>${rows}</table>
  </body>
</html>`;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
