"use client";

// (personal) 레이아웃 하위 화면이 공유하는 앱 상태.
// - member / logout : 사이드바·설정 계정 섹션에서 사용
// - updateMember    : 닉네임 변경 등 회원 정보가 바뀌었을 때 레이아웃 상태 갱신
// - extension       : 크롬 확장 상태 (사이드바 EXTENSION 카드). 화면이 보이는 동안 STATUS_POLL_MS 마다,
//                     탭으로 돌아올 때마다 확장에 묻는다 — 확장 팝업에서 켜고 끄거나 무동작으로 저절로 멈춘 것도 따라간다
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { MemberResponse } from "@/lib/api";
import {
  confirmNotice,
  getExtensionStatus,
  NoticeRequiredError,
  startRecording,
  stopRecording,
} from "@/lib/extension";

/** 확장 상태를 다시 묻는 간격 */
export const STATUS_POLL_MS = 3_000;

export type ExtensionView =
  /** 아직 한 번도 못 물어봄 (첫 답 전) */
  | { kind: "checking" }
  /** 설치 안 함 · 꺼짐 · 크롬 아님 · 답 없음 */
  | { kind: "missing" }
  /** 확장이 로그아웃이거나 다른 회원으로 로그인됨 → 연결 페이지에서 다시 연결 */
  | { kind: "needsLogin" }
  /** 이 회원으로 연결됨. recording null = 수집 상태를 알려 주지 않는 옛 확장. notice null = 수집 안내를 모르는 옛 확장 */
  | { kind: "connected"; recording: boolean | null; startedAt: number | null; notice: boolean | null };

export interface PersonalContextValue {
  member: MemberResponse;
  updateMember: (member: MemberResponse) => void;
  logout: () => void;
  extension: ExtensionView;
  /** 수집 시작 이후 경과 초 (기록 중이 아니면 0) */
  recordingSeconds: number;
  /** 수집 시작 · 종료를 확장에 보내는 중 */
  recordingBusy: boolean;
  /** 마지막 시작 · 종료 실패 문구 (성공하거나 상태가 바뀌면 지움) */
  recordingError: string | null;
  /** 기록 중이면 종료, 아니면 시작. 수집 안내를 확인하기 전이면 시작 대신 안내 창을 연다 (#123) */
  toggleRecording: () => Promise<void>;
  /** 수집 안내 창이 열려 있는지 (#123) */
  noticeOpen: boolean;
  /** 안내 창 닫기 — 시작하지 않는다 */
  closeNotice: () => void;
  /** 안내 창 [확인하고 시작] — 확장에 확인 저장 → 시작 */
  confirmNoticeAndStart: () => Promise<void>;
}

const Ctx = createContext<PersonalContextValue | null>(null);

export function PersonalProvider({
  member,
  updateMember,
  logout,
  children,
}: {
  member: MemberResponse;
  updateMember: (member: MemberResponse) => void;
  logout: () => void;
  children: ReactNode;
}) {
  const [extension, setExtension] = useState<ExtensionView>({ kind: "checking" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  // 마지막으로 보낸 요청 번호. 늦게 도착한 옛 답(예: 시작 버튼 전에 보낸 상태 묻기)이 새 상태를 덮지 않게 한다
  const gen = useRef(0);
  const memberId = member.id;

  const refresh = useCallback(async () => {
    const my = ++gen.current;
    const s = await getExtensionStatus();
    if (my !== gen.current) return;
    if (!s) setExtension({ kind: "missing" });
    else if (!s.loggedIn || s.memberId !== memberId) setExtension({ kind: "needsLogin" });
    else setExtension({ kind: "connected", recording: s.recording, startedAt: s.startedAt, notice: s.notice });
  }, [memberId]);

  useEffect(() => {
    let alive = true;
    const generation = gen; // 정리 함수에서 쓸 카운터 (화면 요소가 아니라 늦게 온 답을 가르는 번호)
    const tick = () => {
      if (alive && document.visibilityState === "visible") void refresh();
    };
    tick();
    const t = setInterval(tick, STATUS_POLL_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      alive = false;
      generation.current++; // 떠난 뒤 도착하는 답은 버린다
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [refresh]);

  const recording = extension.kind === "connected" && extension.recording === true;
  const startedAt = extension.kind === "connected" ? extension.startedAt : null;

  // 기록 중에만 1초마다 시계를 돌린다. 경과 시간은 확장이 시작한 시각 기준이라 새로 고쳐도 이어진다
  useEffect(() => {
    if (!recording) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [recording]);

  // 확장 상태가 바뀌면(팝업에서 켬 · 연결 끊김 등) 지난 실패 문구는 의미가 없다
  useEffect(() => setError(null), [extension.kind, recording]);

  const recordingSeconds = recording && startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;

  // 시작 · 종료 공통 (before = 시작 전에 할 일, 예: 안내 확인 저장). 안내 확인 전이라 거절되면 안내 창을 연다 (#123)
  const run = useCallback(
    async (stop: boolean, before?: () => Promise<void>) => {
      if (extension.kind !== "connected" || busy) return;
      const my = ++gen.current;
      setBusy(true);
      setError(null);
      try {
        if (before) await before();
        const r = stop ? await stopRecording() : await startRecording();
        if (my === gen.current) {
          setNoticeOpen(false);
          setExtension({
            kind: "connected",
            recording: r.recording,
            startedAt: r.startedAt,
            notice: before ? true : extension.notice,
          });
        }
      } catch (e) {
        if (my === gen.current) {
          if (e instanceof NoticeRequiredError) setNoticeOpen(true);
          else setError(e instanceof Error ? e.message : String(e));
        }
        void refresh(); // 실패해도 실제 상태는 다시 맞춘다 (예: 확장에서 로그아웃돼 거절)
      } finally {
        setBusy(false);
      }
    },
    [extension, busy, refresh],
  );

  const toggleRecording = useCallback(async () => {
    if (extension.kind !== "connected" || extension.recording === null || busy) return;
    // 확인 전인 걸 알면 시작 명령을 보내기 전에 안내 창부터 (notice null = 모르는 옛 확장 → 전처럼 바로 시작)
    if (!extension.recording && extension.notice === false) {
      setError(null);
      setNoticeOpen(true);
      return;
    }
    await run(extension.recording);
  }, [extension, busy, run]);

  const closeNotice = useCallback(() => setNoticeOpen(false), []);
  const confirmNoticeAndStart = useCallback(() => run(false, confirmNotice), [run]);

  return (
    <Ctx.Provider
      value={{
        member,
        updateMember,
        logout,
        extension,
        recordingSeconds,
        recordingBusy: busy,
        recordingError: error,
        toggleRecording,
        noticeOpen,
        closeNotice,
        confirmNoticeAndStart,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function usePersonal(): PersonalContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePersonal must be used inside PersonalProvider");
  return v;
}

/** 초 → "23분 14초" / "1시간 02분 05초" */
export function formatElapsed(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}시간 ${String(m).padStart(2, "0")}분 ${String(s).padStart(2, "0")}초`;
  return `${m}분 ${String(s).padStart(2, "0")}초`;
}
