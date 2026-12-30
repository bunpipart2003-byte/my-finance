import { Capacitor } from '@capacitor/core';
import { fmtDateTime } from './format';

export type Table = { title: string; headers: string[]; rows: (string | number)[][] };

/** บันทึก/แชร์ไฟล์: บนเว็บดาวน์โหลด, บน Android บันทึกแล้วเปิดเมนูแชร์ */
export async function saveFile(blob: Blob, filename: string) {
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const b64 = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(',')[1] ?? '');
      r.onerror = () => rej(r.error);
      r.readAsDataURL(blob);
    });
    const w = await Filesystem.writeFile({ path: filename, data: b64, directory: Directory.Cache });
    await Share.share({ title: filename, url: w.uri, dialogTitle: 'บันทึกหรือส่งไฟล์' });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const csvCell = (v: string | number) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && isNaN(Number(s))) s = "'" + s; // กันสูตรอันตรายเมื่อเปิดใน Excel
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportCsv(t: Table, filename: string) {
  const text = [t.headers, ...t.rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  await saveFile(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), filename);
}

export async function exportXlsx(tables: Table[], filename: string) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  for (const t of tables) {
    const ws = XLSX.utils.aoa_to_sheet([t.headers, ...t.rows]);
    ws['!cols'] = t.headers.map((h, i) => ({ wch: Math.max(h.length, ...t.rows.map((r) => String(r[i] ?? '').length)) + 2 }));
    XLSX.utils.book_append_sheet(wb, ws, t.title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
  }
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  await saveFile(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename);
}

let fontB64: string | null = null;
async function thaiFont(): Promise<string> {
  if (fontB64) return fontB64;
  const buf = await (await fetch(`${import.meta.env.BASE_URL}fonts/Sarabun-Regular.ttf`)).arrayBuffer();
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  fontB64 = btoa(s);
  return fontB64;
}

export async function exportPdf(title: string, summary: [string, string][], tables: Table[], filename: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.addFileToVFS('Sarabun.ttf', await thaiFont());
  doc.addFont('Sarabun.ttf', 'Sarabun', 'normal');
  doc.setFont('Sarabun');
  doc.setFontSize(18);
  doc.text('MY FINANCE', 40, 48);
  doc.setFontSize(13);
  doc.text(title, 40, 70);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text('สร้างเมื่อ ' + fmtDateTime(new Date().toISOString()), 40, 86);
  doc.setTextColor(0);
  let y = 104;
  autoTable(doc, { startY: y, body: summary, theme: 'plain', styles: { font: 'Sarabun', fontSize: 11 }, columnStyles: { 1: { halign: 'right' } } });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
  for (const t of tables) {
    if (!t.rows.length) continue;
    doc.setFontSize(12);
    doc.text(t.title, 40, y);
    autoTable(doc, {
      startY: y + 6, head: [t.headers], body: t.rows.map((r) => r.map(String)),
      styles: { font: 'Sarabun', fontSize: 9 }, headStyles: { fillColor: [11, 106, 69], font: 'Sarabun' },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }
  await saveFile(doc.output('blob'), filename);
}
