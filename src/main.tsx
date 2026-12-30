import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { initTheme } from './lib/theme';

// ใส่สีธีมก่อนวาดหน้าแรก (หน้าโหลด หน้าเข้าสู่ระบบ และหน้าล็อกใช้ธีมเดียวกัน)
initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
