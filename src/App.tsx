import { useEffect, useRef, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { UiProvider } from './context/UiContext';
import { supabaseConfigured } from './lib/supabase';
import { syncNotifications } from './lib/notify';
import { Layout } from './components/Layout';
import { Button, Spinner } from './components/ui';
import { AuthPage, SetupNeeded } from './pages/AuthPage';
import { LockScreen } from './pages/LockScreen';
import { Dashboard } from './pages/Dashboard';
import { Transactions } from './pages/Transactions';
import { Debts, DebtDetail } from './pages/Debts';
import { DebtImport } from './pages/DebtImport';
import { Savings, GoalDetail } from './pages/Savings';
import { Budgets } from './pages/Budgets';
import { CalendarPage } from './pages/Calendar';
import { Reports } from './pages/Reports';
import { Settings, Categories, Bills } from './pages/Settings';
import { Notifications } from './pages/Notifications';
import { Rewards } from './pages/Rewards';
import { DebtScan } from './pages/DebtScan';
import { useBadgeWatcher } from './lib/useGame';

const LOCK_AFTER_MS = 60_000;

function useTheme() {
  const { data, saveProfile } = useData();
  const theme = data.profile?.theme ?? 'light';
  // ดีไซน์ใหม่ใช้พื้นสว่างเป็นหลัก: เปลี่ยนจากโหมดมืดเป็นสว่างให้ครั้งเดียว (เปลี่ยนกลับได้ในตั้งค่า)
  useEffect(() => {
    if (!data.profile) return;
    try {
      if (localStorage.getItem('mf_light_v1')) return;
      localStorage.setItem('mf_light_v1', '1');
    } catch { return; }
    if (data.profile.theme === 'dark') void saveProfile({ theme: 'light' }).catch(() => {});
  }, [data.profile, saveProfile]);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#111713' : '#fbf8f1');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

function Shell() {
  const { data, loading, error, reload, setLocal } = useData();
  const [locked, setLocked] = useState(true);
  const synced = useRef(false);
  useTheme();
  useBadgeWatcher();

  // สร้างการแจ้งเตือน (ใกล้วันชำระหนี้ บิล เงินเดือน งบใกล้หมด) หลังโหลดข้อมูลครั้งแรก
  useEffect(() => {
    if (loading || !data.profile || synced.current) return;
    synced.current = true;
    syncNotifications(data).then((rows) => setLocal('notifications', rows)).catch(() => {});
  }, [loading, data, setLocal]);

  // ล็อกหน้าจอเมื่อออกจากแอปเกิน 1 นาที
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (loading && !data.profile) return <div className="min-h-screen bg-ink-900 text-white"><Spinner label="กำลังโหลดข้อมูล…" /></div>;
  if (error && !data.profile)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink-900 p-6 text-center text-white">
        <p>{error}</p>
        <Button onClick={reload}>ลองใหม่</Button>
      </div>
    );
  if (data.profile?.pin_hash && locked) return <LockScreen onUnlock={() => setLocked(false)} />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="debts" element={<Debts />} />
        <Route path="debts/import" element={<DebtImport />} />
        <Route path="debts/:id" element={<DebtDetail />} />
        <Route path="goals" element={<Savings />} />
        <Route path="goals/:id" element={<GoalDetail />} />
        <Route path="savings" element={<Navigate to="/goals" replace />} />
        <Route path="rewards" element={<Rewards />} />
        <Route path="debts/scan" element={<DebtScan />} />
        <Route path="budgets" element={<Budgets />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="settings/categories" element={<Categories />} />
        <Route path="bills" element={<Bills />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function Gate() {
  const { ready, user } = useAuth();
  if (!supabaseConfigured) return <SetupNeeded />;
  if (!ready) return <div className="min-h-screen bg-ink-900 text-white"><Spinner /></div>;
  if (!user) return <AuthPage />;
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  );
}

export default function App() {
  return (
    <UiProvider>
      <AuthProvider>
        <HashRouter>
          <Gate />
        </HashRouter>
      </AuthProvider>
    </UiProvider>
  );
}
