import { useEffect, useMemo, useRef } from 'react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { supabase } from './supabase';
import { badgeState, levelInfo, missionClaimed, missionPeriod, missions, pendingBadges, streakInfo, totalXp, type Mission } from './game';
import type { GameEvent } from './types';

/** สถานะเกมทั้งหมด คำนวณจากข้อมูลจริง (อ่านอย่างเดียว) */
export function useGameState() {
  const { data, gameReady } = useData();
  return useMemo(() => {
    const xp = totalXp(data.gameEvents);
    return { ready: gameReady, xp, level: levelInfo(xp), streak: streakInfo(data), missions: missions(data), badges: badgeState(data) };
  }, [data, gameReady]);
}

/** ปลดล็อกเหรียญรางวัลอัตโนมัติเมื่อทำเงื่อนไขสำเร็จ (บันทึกเฉพาะแต้ม ไม่แตะยอดเงิน) */
export function useBadgeWatcher() {
  const { data, gameReady, loading, setLocal } = useData();
  const { celebrate } = useUi();
  const busy = useRef(new Set<string>());
  useEffect(() => {
    if (!gameReady || loading || !data.profile) return;
    const todo = pendingBadges(data).filter((b) => !busy.current.has(b.code));
    if (!todo.length) return;
    todo.forEach((b) => busy.current.add(b.code));
    (async () => {
      const { data: rows, error } = await supabase.from('game_events')
        .upsert(todo.map((b) => ({ kind: 'badge', code: b.code, period: '', xp: b.xp })), { onConflict: 'user_id,kind,code,period', ignoreDuplicates: true })
        .select();
      if (error) { todo.forEach((b) => busy.current.delete(b.code)); return; }
      const added = (rows ?? []) as GameEvent[];
      if (!added.length) return;
      setLocal('gameEvents', [...data.gameEvents.filter((e) => !added.some((a) => a.id === e.id)), ...added]);
      const before = levelInfo(totalXp(data.gameEvents)).level;
      const after = levelInfo(totalXp(data.gameEvents) + added.reduce((a, e) => a + e.xp, 0)).level;
      for (const e of added) {
        const b = todo.find((x) => x.code === e.code);
        if (b) celebrate({ kind: b.xp >= 150 ? 'big' : 'coin', title: `ปลดล็อก: ${b.title}`, text: b.desc, xp: b.xp || undefined });
      }
      if (after > before) celebrate({ kind: 'big', title: `LEVEL UP! ${after}`, text: `ตอนนี้คุณคือ "${levelInfo(totalXp(data.gameEvents) + added.reduce((a, e) => a + e.xp, 0)).title}"` });
    })();
  }, [data, gameReady, loading, setLocal, celebrate]);
}

/** รับรางวัลภารกิจ */
export function useClaimMission() {
  const { data, create } = useData();
  const { celebrate, toast } = useUi();
  return async (m: Mission) => {
    if (m.progress < m.goal || missionClaimed(data, m)) return;
    try {
      const before = levelInfo(totalXp(data.gameEvents)).level;
      await create('gameEvents', { kind: 'mission', code: m.code, period: missionPeriod(m), xp: m.xp });
      celebrate({ kind: 'coin', title: m.title, xp: m.xp });
      const after = levelInfo(totalXp(data.gameEvents) + m.xp);
      if (after.level > before) celebrate({ kind: 'big', title: `LEVEL UP! ${after.level}`, text: `ตอนนี้คุณคือ "${after.title}"` });
    } catch {
      toast('รับรางวัลไม่สำเร็จ ลองใหม่อีกครั้ง', 'err');
    }
  };
}
