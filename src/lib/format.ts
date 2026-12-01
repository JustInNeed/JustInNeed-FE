// 표시용 포맷 헬퍼 — API의 ISO 날짜/URL을 화면 텍스트로 변환.
import type { SessionStatus } from "./api/types";

export function hostFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0];
  }
}

/** "2026-06-16T23:22:30" → "2026-06-16" */
export function formatDate(iso: string): string {
  return iso.slice(0, 10);
}

/** "2026-06-16T23:22:30" → "23:22" */
export function formatTime(iso: string): string {
  const t = iso.split("T")[1] ?? "";
  return t.slice(0, 5);
}

/** "2026-06-16T23:22:30" → "2026-06-16 23:22" */
export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} ${formatTime(iso)}`;
}

/** 시작/종료 시각으로 소요 시간 계산 → "1시간 34분" / "39분". 종료 전이면 null. */
export function formatDuration(startedAt: string, endedAt: string | null): string | null {
  if (!endedAt) return null;
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(ms) || ms < 0) return null;
  const min = Math.round(ms / 60000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}시간 ${m}분` : `${m}분`;
}

/** 저장한 시각(밀리초) → "방금 전" · "5분 전" · "3시간 전" · "4일 전" */
export function savedAgo(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return "방금 전";
  if (min < 60) return `${min}분 전`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
}

export const STATUS_LABEL: Record<SessionStatus, string> = {
  COLLECTING: "수집 중",
  READY: "분석 대기",
  ANALYZING: "분석 중",
  COMPLETED: "분석 완료",
  FAILED: "분석 실패",
  MERGE_PENDING: "처리 대기",
};

/** 해시태그 표시용 — '# 여행' 처럼 '#' 뒤에 공백 하나 (사용자 결정 2026-11-18). 이미 '#' 가 붙어 있어도 같은 모양으로 맞춘다 */
export function withHash(tag: string): string {
  return `# ${withoutHash(tag)}`;
}

/** 표시용 '# 여행' · '#여행' → 저장 · 요청용 raw 태그 '여행' */
export function withoutHash(tag: string): string {
  return tag.replace(/^#\s*/, "");
}

/** 원문 URL 만 공개해 제목이 없는 세션의 제목 자리 문구 */
export const LINK_ONLY_SESSION_TITLE = "원문 링크만 공개된 세션";
