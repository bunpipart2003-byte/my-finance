/** อ่านข้อความจากรูปและ PDF ในเครื่อง (ไม่ส่งเอกสารออกไปที่ไหน) */
import type { Line } from './scanParse';

const abs = (p: string) => new URL(`${import.meta.env.BASE_URL}${p}`, location.href).href;

type Progress = (msg: string, pct: number) => void;

let workerP: Promise<import('tesseract.js').Worker> | null = null;
async function ocrWorker(onLog?: (pct: number) => void) {
  if (!workerP) {
    workerP = (async () => {
      const { createWorker } = await import('tesseract.js');
      return createWorker(['tha', 'eng'], 1, {
        workerPath: abs('ocr/worker.min.js'),
        corePath: abs('ocr/core'),
        langPath: abs('ocr/lang'),
        gzip: false,
        logger: (m: { status: string; progress: number }) => { if (m.status === 'recognizing text') onLog?.(m.progress); },
      });
    })().catch((e) => { workerP = null; throw e; });
  }
  return workerP;
}

/** ย่อรูปให้ด้านยาวไม่เกิน max และคืนเป็น canvas */
async function toCanvas(file: Blob, max = 2400): Promise<HTMLCanvasElement> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

async function ocrCanvas(c: HTMLCanvasElement): Promise<Line[]> {
  const w = await ocrWorker();
  const { data } = await w.recognize(c, {}, { text: true, blocks: true });
  const out: Line[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) {
    const t = l.text.trim();
    if (t) out.push({ text: t, conf: Math.round(l.confidence) });
  }
  if (!out.length && data.text) data.text.split('\n').filter((t) => t.trim()).forEach((t) => out.push({ text: t, conf: Math.round(data.confidence) }));
  return out;
}

export interface ReadResult { lines: Line[]; pages: number; usedOcr: boolean; previews: Blob[] }

export async function readDocuments(files: File[], progress: Progress): Promise<ReadResult> {
  const lines: Line[] = [];
  const previews: Blob[] = [];
  let pages = 0, usedOcr = false;
  for (let fi = 0; fi < files.length; fi++) {
    const f = files[fi];
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      const pdfjs = await import('pdfjs-dist');
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
      for (let p = 1; p <= Math.min(doc.numPages, 20); p++) {
        pages++;
        progress(`อ่าน PDF หน้า ${p}/${doc.numPages}`, (fi + p / doc.numPages) / files.length);
        const page = await doc.getPage(p);
        const tc = await page.getTextContent();
        // จัดข้อความเป็นบรรทัดตามตำแหน่ง y แล้วเรียงตาม x
        const rows = new Map<number, { x: number; s: string }[]>();
        for (const it of tc.items as { str: string; transform: number[] }[]) {
          if (!it.str?.trim()) continue;
          const y = Math.round(it.transform[5] / 3);
          rows.set(y, [...(rows.get(y) ?? []), { x: it.transform[4], s: it.str }]);
        }
        const textLines = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, r]) => r.sort((a, b) => a.x - b.x).map((x) => x.s).join(' ').replace(/\s+/g, ' ').trim());
        if (textLines.join('').length > 40) {
          textLines.forEach((t) => lines.push({ text: t, conf: 100 }));
        } else {
          // PDF ที่เป็นภาพสแกน: แปลงเป็นรูปแล้วใช้ OCR
          usedOcr = true;
          const vp = page.getViewport({ scale: 2 });
          const c = document.createElement('canvas');
          c.width = vp.width; c.height = vp.height;
          await page.render({ canvasContext: c.getContext('2d')!, viewport: vp, canvas: c }).promise;
          progress(`กำลังอ่านภาพ PDF หน้า ${p} (อาจใช้เวลาสักครู่)`, (fi + p / doc.numPages) / files.length);
          lines.push(...(await ocrCanvas(c)));
        }
      }
    } else if (f.type.startsWith('image/')) {
      pages++; usedOcr = true;
      progress(`กำลังอ่านรูปที่ ${fi + 1}/${files.length} (อาจใช้เวลาสักครู่)`, fi / files.length);
      const c = await toCanvas(f);
      previews.push(await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? f), 'image/jpeg', 0.85)));
      lines.push(...(await ocrCanvas(c)));
    } else throw new Error(`ไม่รองรับไฟล์ ${f.name} ใช้รูปภาพหรือ PDF`);
  }
  progress('อ่านเสร็จแล้ว', 1);
  return { lines, pages, usedOcr, previews };
}
