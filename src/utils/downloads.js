import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { schoolSettingsAPI } from '../services/api.js';

/**
 * Downloads used across modules: one Excel layout and one PDF layout, so every export looks the same.
 *   columns: [{ key, label, width?, align?: 'right' }]   rows: [{ [key]: value }]
 */

let branding = null;
export async function schoolBranding() {
  if (branding) return branding;
  try {
    branding = (await schoolSettingsAPI.get()).data || {};
  } catch {
    branding = {};
  }
  return branding;
}

const stamp = () => new Date().toISOString().slice(0, 10);
const safeName = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cell = (v) => (v === null || v === undefined ? '' : v);

/** sheets: [{ name, columns, rows }] -> one .xlsx with a tab per sheet. */
export function downloadExcel(filename, sheets) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const data = [s.columns.map((c) => c.label), ...s.rows.map((r) => s.columns.map((c) => cell(r[c.key])))];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols'] = s.columns.map((c) => ({ wch: c.width || Math.min(40, Math.max(c.label.length + 2, ...s.rows.slice(0, 200).map((r) => String(cell(r[c.key])).length + 2))) }));
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: data.length - 1, c: s.columns.length - 1 } }) };
    XLSX.utils.book_append_sheet(wb, ws, String(s.name).slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
  }
  XLSX.writeFile(wb, `${safeName(filename)}-${stamp()}.xlsx`);
}

/**
 * A branded A4 report: school logo and name, title, optional summary figures, then the table.
 * opts: { title, subtitle, columns, rows, filename, summary?: [{label, value}], landscape? }
 */
export async function downloadPdf(opts) {
  const { title, subtitle = '', columns, rows, filename, summary = [] } = opts;
  const landscape = opts.landscape ?? columns.length > 6;
  const school = await schoolBranding();
  const schoolName = school.school_name || "St. Mark's College Namagoma";
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: landscape ? 'landscape' : 'portrait' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 12;
  const brand = [5, 150, 105];
  const ink = [15, 23, 42];
  const muted = [100, 116, 139];
  const line = [226, 232, 240];

  doc.setFillColor(...brand);
  doc.rect(0, 0, W, 2.5, 'F');
  let x = M;
  if (school.logo) {
    try {
      const p = doc.getImageProperties(school.logo);
      const h = 12;
      const w = Math.min(24, (p.width / p.height) * h);
      doc.addImage(school.logo, p.fileType || 'PNG', M, 8, w, h);
      x = M + w + 4;
    } catch {
      /* an unreadable logo should not stop the download */
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...ink);
  doc.text(schoolName.toUpperCase(), x, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text('Skool Monitor', x, 18);
  doc.text(`Generated ${new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, W - M, 13, { align: 'right' });
  doc.setDrawColor(...line);
  doc.line(M, 24, W - M, 24);

  doc.setFillColor(...brand);
  doc.roundedRect(M, 29, 1.5, 10, 0.7, 0.7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...ink);
  doc.text(title, M + 4.5, 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  doc.text(`${subtitle}${subtitle ? '  ·  ' : ''}${rows.length} record${rows.length === 1 ? '' : 's'}`, M + 4.5, 39.5);

  let y = 45;
  if (summary.length) {
    const gap = 3;
    const n = Math.min(summary.length, landscape ? 6 : 4);
    const w = (W - M * 2 - gap * (n - 1)) / n;
    summary.slice(0, n).forEach((s, i) => {
      const cx = M + i * (w + gap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...line);
      doc.roundedRect(cx, y, w, 15, 2, 2, 'FD');
      doc.setFontSize(7);
      doc.setTextColor(...muted);
      doc.text(String(s.label), cx + 3.5, y + 5.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(...ink);
      doc.text(String(s.value), cx + 3.5, y + 12);
      doc.setFont('helvetica', 'normal');
    });
    y += 20;
  }

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, top: 14, bottom: 14 },
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => String(cell(r[c.key])))),
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: rows.length > 300 ? 7 : 8, textColor: ink, cellPadding: { top: 2.2, bottom: 2.2, left: 2, right: 2 }, overflow: 'linebreak' },
    headStyles: { fillColor: [236, 253, 245], textColor: [6, 95, 70], fontStyle: 'bold', fontSize: 7.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: Object.fromEntries(columns.map((c, i) => [i, c.align === 'right' ? { halign: 'right' } : {}])),
    didDrawPage: () => {
      doc.setFillColor(...brand);
      doc.rect(0, 0, W, 2.5, 'F');
    },
  });

  const pages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...line);
    doc.line(M, H - 9, W - M, H - 9);
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(`${title} · ${schoolName}`, M, H - 5);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 5, { align: 'right' });
  }
  doc.save(`${safeName(filename || title)}-${stamp()}.pdf`);
}

/** An image URL as a data URL for jsPDF (null when it cannot be read, e.g. blocked or missing). */
async function imageData(src) {
  if (!src) return null;
  if (String(src).startsWith('data:')) return src;
  // Give up after 6 s, so a slow or blocked photo never holds up the download (initials are used instead).
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 6000);
  try {
    const res = await fetch(src, { signal: stop.signal });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One person's profile as a branded A4 page: school header, photo (or initials), name, code and role,
 * status chips, then each section with a green title and its fields in three columns.
 * opts: { name, code, subtitle, chips: [string], photo?, initials, sections: [{ title, items: [{ label, value }] }], filename }
 */
export async function downloadProfilePdf(opts) {
  const { name, code = '', subtitle = '', chips = [], initials = '', sections = [], filename } = opts;
  const school = await schoolBranding();
  const schoolName = school.school_name || "St. Mark's College Namagoma";
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 14;
  const brand = [4, 120, 87];
  const ink = [17, 24, 39];
  const muted = [107, 114, 128];
  const line = [229, 231, 235];
  const bottom = H - 16;

  const pageTop = () => {
    doc.setFillColor(5, 150, 105);
    doc.rect(0, 0, W, 2.5, 'F');
  };
  pageTop();
  let x = M;
  if (school.logo) {
    try {
      const p = doc.getImageProperties(school.logo);
      const h = 12;
      const w = Math.min(24, (p.width / p.height) * h);
      doc.addImage(school.logo, p.fileType || 'PNG', M, 8, w, h);
      x = M + w + 4;
    } catch { /* an unreadable logo should not stop the download */ }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...ink);
  doc.text(schoolName.toUpperCase(), x, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text('Staff profile', x, 18);
  doc.text(`Generated ${new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, W - M, 13, { align: 'right' });
  doc.setDrawColor(...line);
  doc.line(M, 24, W - M, 24);

  // Person: photo or initials, then code, name, role and chips.
  const top = 30;
  const box = 26;
  const photo = await imageData(opts.photo);
  let drewPhoto = false;
  if (photo) {
    try {
      const p = doc.getImageProperties(photo);
      doc.addImage(photo, p.fileType || 'JPEG', M, top, box, box);
      drewPhoto = true;
    } catch { /* fall back to initials */ }
  }
  if (!drewPhoto) {
    doc.setDrawColor(...line);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(M, top, box, box, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...brand);
    doc.text(initials || '?', M + box / 2, top + box / 2 + 2.2, { align: 'center' });
  }
  const tx = M + box + 6;
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...brand);
  if (code) doc.text(String(code), tx, top + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...ink);
  doc.text(String(name || 'Unknown'), tx, top + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...muted);
  if (subtitle) doc.text(String(subtitle), tx, top + 18);
  let cx = tx;
  doc.setFontSize(8);
  for (const chip of chips.filter(Boolean)) {
    const w = doc.getTextWidth(String(chip)) + 6;
    doc.setDrawColor(...line);
    doc.roundedRect(cx, top + 21, w, 5.5, 2.75, 2.75, 'S');
    doc.setTextColor(55, 65, 81);
    doc.text(String(chip), cx + 3, top + 24.8);
    cx += w + 2;
  }

  // Sections: green title over a line, then label/value pairs in three columns.
  let y = top + box + 9;
  const colW = (W - M * 2 - 8) / 3;
  const newPage = () => {
    doc.addPage();
    pageTop();
    y = 14;
  };
  for (const sec of sections) {
    const items = sec.items || [];
    if (!items.length) continue;
    // Keep a section's title with its first row of fields (never a title alone at the foot of a page).
    doc.setFontSize(9.5);
    const firstLines = Math.max(...items.slice(0, 3).map((it) => doc.splitTextToSize(String(it.value ?? '-') || '-', colW - 2).length));
    if (y + 8 + 5 + firstLines * 4.4 + 3 > bottom) newPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...brand);
    doc.text(sec.title, M, y);
    doc.setDrawColor(...line);
    doc.line(M, y + 2, W - M, y + 2);
    y += 8;
    for (let i = 0; i < items.length; i += 3) {
      const row = items.slice(i, i + 3).map((it) => {
        const value = it.value === null || it.value === undefined || it.value === '' ? '-' : String(it.value);
        doc.setFontSize(9.5);
        return { label: String(it.label), lines: doc.splitTextToSize(value, colW - 2) };
      });
      const rowH = 5 + Math.max(...row.map((r) => r.lines.length)) * 4.4 + 3;
      if (y + rowH > bottom) newPage();
      row.forEach((r, c) => {
        const px = M + c * (colW + 4);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...muted);
        doc.text(r.label, px, y);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(...ink);
        doc.text(r.lines, px, y + 4.6);
      });
      y += rowH;
    }
    y += 3;
  }

  const pages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...line);
    doc.line(M, H - 9, W - M, H - 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(`${name} · ${schoolName} · Confidential`, M, H - 5);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 5, { align: 'right' });
  }
  doc.save(`${safeName(filename || `${name} profile`)}-${stamp()}.pdf`);
}
