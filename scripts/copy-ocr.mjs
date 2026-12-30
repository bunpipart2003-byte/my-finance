import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
// คัดลอกไฟล์ OCR (Tesseract) และข้อมูลภาษาไทย/อังกฤษเข้า public/ocr เพื่อให้อ่านเอกสารได้ในเครื่อง ไม่ต้องใช้อินเทอร์เน็ต
import { cpSync, mkdirSync } from 'node:fs';
const out = 'public/ocr';
mkdirSync(`${out}/core`, { recursive: true });
mkdirSync(`${out}/lang`, { recursive: true });
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`);
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'])
  cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/core/${f}`);
for (const l of ['tha', 'eng'])
  // เก็บแบบไม่บีบอัด เพราะตอนสร้าง APK ระบบ Android จะแตกไฟล์ .gz และตัดนามสกุลทิ้ง ทำให้หาไฟล์ไม่เจอ
  writeFileSync(`${out}/lang/${l}.traineddata`, gunzipSync(readFileSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`)));
console.log('OCR files copied to', out);
