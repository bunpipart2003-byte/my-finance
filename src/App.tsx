import { DisplayPage } from './pages/DisplayPage';
import { Investments } from './pages/Investments';
import { MediaPage } from './pages/MediaPage';
import { MediaProvider } from './context/MediaContext';
import { useEffect, useRef, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { UiProvider } from './context/UiContext';
import { CharacterProvider } from './context/CharacterContext';
import { SplashProvider, useSplash } from './context/SplashContext';
import { Splash } from './components/Splash';
import { supabaseConfigured } from './lib/supabase';
import { syncNotifications } from './lib/notify';
import { Layout } from './components/Layout';
import { Button, Skeleton, Spinner, anySheetOpen, closeTopSheet } from './components/ui';
import { AuthPage, SetupNeeded } from './pages/AuthPage';
import { App as CapApp } from '@capacitor/app';
import { bioEnabled, getAutoLock, getLockState, isNative, pushWidget, sget } from './lib/security';
import { runAutoBackup } from './lib/autoBackup';
import { DEFAULT_MODE, DEFAULT_THEME, saveMode, saveTheme } from './lib/theme';
import { cashBalance, debtStats } from './lib/calc';
import { money } from './lib/format';
import { LockScreen } from './pages/LockScreen';
import { Dashboard } from './pages/Dashboard';
import { Transactions } from './pages/Transactions';
import { Debts, DebtDetail } from './pages/Debts';
import { DebtImport } from './pages/DebtImport';
import { Savings, GoalDetail } from './pages/Savings';
import { Budgets } from './pages/Budgets';
import { CalendarPage } from './pages/Calendar';
import { Reports } from './pages/Reports';
import { Compare } from './pages/Compare';
import { ImportCsv } from './pages/ImportCsv';
import { Settings, Categories, Bills } from './pages/Settings';
import { Notifications } from './pages/Notifications';
import { Rewards } from './pages/Rewards';
import { DebtScan } from './pages/DebtScan';
import { DebtPlan } from './pages/DebtPlan';
import { MonthSummary } from './pages/MonthSummary';
import { Profile } from './pages/Profile';
import { HealthPage } from './pages/Health';
import { Assistant } from './pages/Assistant';
import { Wallets } from './pages/Wallets';
import { EmergencyPage, ForecastPage, SalaryPlanner } from './pages/Planning';
import { AuditPage, InsightsPage } from './pages/Insights';
import { Tools } from './pages/Tools';
import { ThemePage } from './pages/ThemePage';
import { CharacterPage } from './pages/CharacterPage';
import { useBadgeWatcher } from './lib/useGame';


/** ธีมและโหมดสีจัดการโดย Theme Manager (src/lib/theme.ts) เก็บในเครื่อง
 *  เปิดรุ่นนี้ครั้งแรก: ตั้งเป็น Karina Midnight Ice โหมดมืดตามที่เลือกเป็นธีมหลัก (เปลี่ยนได้ใน เมนู > ตั้งค่า > ปรับแต่งธีม) */
function useTheme() {
  useEffect(() => {
    try {
      if (localStorage.getItem('mf_ice_v1')) return;
      localStorage.setItem('mf_ice_v1', '1');
    } catch { return; }
    saveTheme(DEFAULT_THEME); saveMode(DEFAULT_MODE);
  }, []);
}

/** ปุ่มย้อนกลับของมือถือ: ปิดหน้าต่างที่เปิดอยู่ก่อน ถ้าไม่มีให้ย้อนหน้า ถ้าอยู่หน้าหลักหรือหน้า PIN ให้พับแอปไว้ (ไม่ปิดแอป ไม่ข้ามหน้า PIN) */
function BackHandler({ locked }: { locked: boolean }) {
  const nav = useNavigate();
  const loc = useLocation();
  const st = useRef({ locked, path: loc.pathname });
  st.current = { locked, path: loc.pathname };
  useEffect(() => { if (locked) document.body.dataset.locked = '1'; else delete document.body.dataset.locked; }, [locked]);
  useEffect(() => {
    if (!isNative) return;
    let sub: { remove: () => void } | undefined;
    void CapApp.addListener('backButton', () => {
      if (st.current.locked) { void CapApp.minimizeApp(); return; }
      if (closeTopSheet()) return;
      if (st.current.path === '/' || st.current.path === '') void CapApp.minimizeApp();
      else nav(-1);
    }).then((h) => { sub = h; });
    return () => sub?.remove();
  }, [nav]);
  return null;
}

function Shell() {
  const { data, loading, error, reload, setLocal, progress, saveProfile } = useData();
  const { user } = useAuth();
  // เปิดแอปใหม่ หรือเข้าสู่ระบบใหม่: เริ่มที่หน้าแรกเสมอ (สลับแอปแล้วกลับมาไม่รีเซ็ต เพราะส่วนนี้ไม่ถูกสร้างใหม่)
  const homeNav = useNavigate();
  const homeLoc = useLocation();
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!user || startedFor.current === user.id) return;
    startedFor.current = user.id;
    if (homeLoc.pathname !== '/' || homeLoc.search) homeNav('/', { replace: true });
  }, [user, homeLoc.pathname, homeLoc.search, homeNav]);
  const splash = useSplash();
  const checked = useRef(false);

  // หน้าเปิดแอป: ขั้นโหลดข้อมูล (20-85%) และขั้นตรวจความปลอดภัย (85-100%) ตามงานจริง
  useEffect(() => {
    if (splash.ready) return;
    if (error && !data.profile) return splash.fail(error, () => { void reload(); });
    if (loading || !data.profile) return splash.report(1, 20 + (65 * progress.done) / Math.max(1, progress.total));
    if (checked.current || !user) return;
    checked.current = true;
    splash.report(2, 88);
    (async () => {
      try { if (data.profile?.pin_hash) await Promise.all([getLockState(user.id), bioEnabled(user.id), getAutoLock()]); } catch { /* หน้าล็อกจะตรวจซ้ำเอง */ }
      splash.complete();
    })();
  }, [splash, loading, error, data.profile, progress, reload, user]);
  const [locked, setLocked] = useState(true);
  const [cover, setCover] = useState(false);
  const synced = useRef(false);
  useTheme();
  useBadgeWatcher();

  // สร้างการแจ้งเตือน (ใกล้วันชำระหนี้ บิล เงินเดือน งบใกล้หมด) หลังโหลดข้อมูลครั้งแรก
  useEffect(() => {
    if (loading || !data.profile || synced.current) return;
    synced.current = true;
    syncNotifications(data).then((rows) => setLocal('notifications', rows)).catch(() => {});
    void runAutoBackup(data).catch(() => {});
    // โหมดความเป็นส่วนตัว: ซ่อนยอดทุกครั้งที่เปิดแอป
    void sget('hide_on_open').then((v) => { if (v === '1' && !data.profile?.hide_amounts) void saveProfile({ hide_amounts: true }).catch(() => {}); });
  }, [loading, data, setLocal, saveProfile]);

  // ล็อกอัตโนมัติ: จดเวลาตอนแอปไปอยู่เบื้องหลัง แล้วล็อกเมื่อกลับมาถ้าเกินเวลาที่ตั้งไว้ (ค่าเริ่มต้น = ทันที)
  const hasPin = !!data.profile?.pin_hash;
  // ซิงก์กับเครื่องอื่น (เช่น มือถือกับคอม): ดึงข้อมูลใหม่เงียบ ๆ ทุก 30 วินาทีขณะเปิดหน้าอยู่ และทันทีเมื่อกลับมาที่หน้านี้
  // ไม่ต้องตั้งค่าใน Supabase และข้ามไปถ้ากำลังกรอกฟอร์มอยู่
  useEffect(() => {
    if (!user) return;
    let last = Date.now();
    const sync = (min: number) => {
      if (document.hidden || !navigator.onLine || anySheetOpen() || Date.now() - last < min) return;
      last = Date.now();
      void reload({ silent: true });
    };
    const id = window.setInterval(() => sync(25000), 30000);
    const onBack = () => { if (!document.hidden) sync(5000); };
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('focus', onBack);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onBack); window.removeEventListener('focus', onBack); };
  }, [user, reload]);
  // ส่งยอดล่าสุดไปที่วิดเจ็ตหน้าจอหลัก (ใช้สูตรเดียวกับหน้าแรก และซ่อนถ้าเปิดโหมดซ่อนยอดเงิน)
  useEffect(() => {
    if (!data.profile || loading) return;
    const hide = !!data.profile.hide_amounts;
    const debt = data.debts.reduce((a, d) => a + debtStats(d, data.debtPayments).remaining, 0);
    const t = new Date();
    void pushWidget(hide ? '••••••' : `${money(cashBalance(data))} ฿`, hide ? '••••' : `${money(debt)} ฿`, `อัปเดต ${t.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} ${t.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`);
  }, [data, loading]);
  useEffect(() => {
    if (!hasPin) return;
    let hiddenAt = 0;
    const away = () => { if (!hiddenAt) hiddenAt = Date.now(); setCover(true); };
    const back = async () => {
      const sec = await getAutoLock();
      if (hiddenAt && Date.now() - hiddenAt >= sec * 1000) setLocked(true);
      hiddenAt = 0;
      setCover(false);
    };
    const onVis = () => (document.hidden ? away() : void back());
    document.addEventListener('visibilitychange', onVis);
    let sub: { remove: () => void } | null = null;
    if (isNative) void CapApp.addListener('appStateChange', ({ isActive }) => (isActive ? void back() : away())).then((h) => { sub = h; });
    return () => { document.removeEventListener('visibilitychange', onVis); sub?.remove(); };
  }, [hasPin]);
  // เว็บบนคอม: ไม่ได้ขยับเมาส์หรือกดแป้น 5 นาที ล็อกกลับไปหน้า PIN (ใช้ PIN เดิม)
  useEffect(() => {
    if (!hasPin || isNative) return;
    let lastAct = Date.now();
    const act = () => { lastAct = Date.now(); };
    const evs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
    evs.forEach((e) => window.addEventListener(e, act, { passive: true }));
    const id = window.setInterval(() => { if (Date.now() - lastAct >= 5 * 60_000) { setLocked(true); lastAct = Date.now(); } }, 15_000);
    return () => { evs.forEach((e) => window.removeEventListener(e, act)); clearInterval(id); };
  }, [hasPin]);

  if (!splash.ready) return null;
  if (loading && !data.profile) return <div className="mx-auto min-h-screen max-w-2xl space-y-4 bg-cream-100 p-4 pt-10 dark:bg-ink-900"><Skeleton className="h-8 w-40" /><Skeleton className="h-44 w-full" /><Skeleton className="h-32 w-full" /><Spinner label="กำลังโหลดข้อมูล…" rows={3} /></div>;
  if (error && !data.profile)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink-900 p-6 text-center text-white">
        <p>{error}</p>
        <Button onClick={() => void reload()}>ลองใหม่</Button>
      </div>
    );
  // หน้าล็อกวางทับหน้าเดิม เพื่อให้สิ่งที่กรอกค้างไว้ (เช่น ระหว่างสแกนเอกสาร) ไม่หายหลังปลดล็อก
  return (
    <>
    <BackHandler locked={!!(hasPin && locked)} />
    {hasPin && locked && <LockScreen onUnlock={() => setLocked(false)} autoBio={splash.finished} />}
    {hasPin && !locked && cover && <div className="fixed inset-0 z-[85] grid place-items-center bg-brand-900" aria-hidden="true"><span className="font-round text-xl font-semibold text-white">MY FINANCE</span></div>}
    <div aria-hidden={hasPin && locked ? true : undefined} {...(hasPin && locked ? { inert: '' } : {})}><Routes>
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
        <Route path="debts/plan" element={<DebtPlan />} />
        <Route path="summary" element={<MonthSummary />} />
        <Route path="profile" element={<Profile />} />
        <Route path="health" element={<HealthPage />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="wallets" element={<Wallets />} />
        <Route path="investments" element={<Investments />} />
        <Route path="forecast" element={<ForecastPage />} />
        <Route path="emergency" element={<EmergencyPage />} />
        <Route path="salary" element={<SalaryPlanner />} />
        <Route path="insights" element={<InsightsPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="tools" element={<Tools />} />
        <Route path="settings/theme" element={<ThemePage />} />
        <Route path="settings/character" element={<CharacterPage />} />
        <Route path="settings/media" element={<MediaPage />} />
        <Route path="settings/display" element={<DisplayPage />} />
        <Route path="budgets" element={<Budgets />} />
        <Route path="compare" element={<Compare />} />
        <Route path="import" element={<ImportCsv />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="settings/categories" element={<Categories />} />
        <Route path="bills" element={<Bills />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes></div>
    </>
  );
}

function Gate() {
  const { ready, user } = useAuth();
  const splash = useSplash();
  // ขั้นเตรียมระบบ: ตรวจการตั้งค่า แล้วรอเช็กการเข้าสู่ระบบ (0-20%)
  useEffect(() => {
    if (!supabaseConfigured) return splash.complete();
    if (!ready) return splash.report(0, 8);
    splash.report(0, 20);
    if (!user) splash.complete();
  }, [ready, user, splash]);
  if (!supabaseConfigured) return <SetupNeeded />;
  if (!ready) return null;
  if (!user) return <AuthPage />;
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  );
}

export default function App() {
  return (
    <MediaProvider>
    <CharacterProvider>
    <UiProvider>
      <SplashProvider>
        <Splash />
        <AuthProvider>
          <HashRouter>
            <Gate />
          </HashRouter>
        </AuthProvider>
      </SplashProvider>
    </UiProvider>
    </CharacterProvider>
    </MediaProvider>
  );
}
