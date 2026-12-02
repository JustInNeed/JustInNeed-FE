// 크롬 확장(JustInNeed 실사용 버전)과 말하는 단일 지점.
// - 메시지 규약은 확장 레포 service/bg-auth.js 와 같다: JIN_STATUS · JIN_CONNECT · JIN_LOGOUT · JIN_START · JIN_STOP · JIN_NOTICE_OK
//   (JIN_STATUS 의 recording · startedAt 과 JIN_START · JIN_STOP 은 확장 #81. 그 전 확장은 모른다 → recording null)
//   (JIN_STATUS 의 notice 와 JIN_NOTICE_OK 는 확장 #95 — 첫 기록 전 수집 안내. 그 전 확장은 모른다 → notice null = 안내 없이 시작)
// - 확장은 웹 토큰을 같이 쓰지 않는다 (refresh 토큰이 1회용이라 나눠 쓰면 서로를 로그아웃시킴).
//   웹이 연결 코드(POST /auth/extension-code)를 받아 넘기면 확장이 자기 전용 토큰으로 바꾼다
// - 확장이 없거나(설치 안 함 · 꺼짐 · 크롬이 아님) 응답이 없으면 "없음"으로 본다. 웹은 확장 없이도 그대로 동작해야 한다
import { issueExtensionCode } from "@/lib/api";

/** 확장 manifest 의 key 로 고정한 ID. 웹스토어에 올려 ID 가 바뀌면 환경 변수로 바꾼다 */
export const EXTENSION_ID = process.env.NEXT_PUBLIC_EXTENSION_ID ?? "pgmclbgdbaiigahdhpnieemifhgoikpa";

// 확장 답을 기다리는 한도. 확장이 멈추면 웹 로그아웃 · 화면이 같이 멈추지 않게, 넘기면 "답 없음"으로 본다.
// 상태 묻기 · 로그아웃은 확장이 저장된 값만 보고 바로 답한다(서버를 안 기다림) — 쉬던 확장이 깨어나는 시간만 넉넉히.
// 연결은 확장이 서버를 두 번 부르고(각 30초 한도) 앞선 확인이 끝나길 기다릴 수 있어 아주 느린 네트워크까지 길게 둔다.
// 연결 한도를 넘겨도 확장은 하던 연결을 마저 끝낸다 — 웹은 기다리기만 그만두고 [다시 시도]를 보여 준다
export const REPLY_TIMEOUT_MS = 5_000;
export const CONNECT_TIMEOUT_MS = 90_000;
// 기록 시작 · 종료는 확장 엔진의 줄(serial)에 서서, 기록 조각을 보내는 중이면 잠깐 밀릴 수 있다
export const RECORD_TIMEOUT_MS = 15_000;

// 로그인 화면을 거쳐 돌아올 때 연결 페이지로 다시 오라는 표시 (탭마다 · OAuth 이동 동안 유지되는 sessionStorage)
const CONNECT_AFTER_LOGIN_KEY = "jin_extension_connect";

export interface ExtensionStatus {
  loggedIn: boolean;
  memberId: number | null;
  version: string;
  /** 기록 중인지. 수집 상태를 알려 주지 않는 옛 확장이면 null */
  recording: boolean | null;
  /** 기록을 시작한 시각(ms). 기록 중이 아니거나 모르면 null */
  startedAt: number | null;
  /** 첫 기록 전 수집 안내를 확인했는지. 안내를 모르는 옛 확장이면 null (#123) */
  notice: boolean | null;
}

/** 기록 시작 · 종료 뒤의 확장 기록 상태 */
export interface RecordingState {
  recording: boolean;
  startedAt: number | null;
}

// 확장이 거절 이유로 주는 짧은 코드 → 사용자 문구. 모르는 건 확장이 준 글자 그대로 보여 준다
const WHY_TEXT: Record<string, string> = {
  "no-login": "확장 프로그램에 로그인이 필요해요.",
  "no-excl": "수집 제외 사이트 목록을 서버에서 받지 못해 시작하지 않았어요. 인터넷 연결을 확인하고 다시 눌러 주세요.",
};

/** 확장이 수집 안내를 확인하기 전이라 시작을 거절함(why 'no-notice', #123) — 안내 창을 띄울 때 */
export class NoticeRequiredError extends Error {
  constructor() {
    super("수집을 시작하기 전에 안내를 확인해 주세요.");
    this.name = "NoticeRequiredError";
  }
}

/** 확장이 설치돼 있지 않음 (또는 꺼짐 · 크롬이 아님) */
export class ExtensionMissingError extends Error {
  constructor() {
    super("확장 프로그램이 설치돼 있지 않아요.");
    this.name = "ExtensionMissingError";
  }
}

interface Reply {
  ok?: boolean;
  why?: string;
  loggedIn?: boolean;
  memberId?: number | null;
  version?: string;
  recording?: boolean;
  startedAt?: number | null;
  notice?: boolean;
}

interface ChromeRuntime {
  sendMessage(extensionId: string, message: unknown, callback: (reply: unknown) => void): void;
  lastError?: { message?: string };
}

// 크롬은 이 사이트와 말할 수 있는 확장이 하나라도 깔려 있어야 웹에 chrome.runtime 을 연다
function runtime(): ChromeRuntime | null {
  if (typeof window === "undefined") return null;
  const rt = (window as unknown as { chrome?: { runtime?: ChromeRuntime } }).chrome?.runtime;
  return rt && typeof rt.sendMessage === "function" ? rt : null;
}

/** 확장에 메시지를 보낸다. 확장이 없거나 timeoutMs 안에 답이 없으면 null */
function send(message: Record<string, unknown>, timeoutMs = REPLY_TIMEOUT_MS): Promise<Reply | null> {
  const rt = runtime();
  if (!rt) return Promise.resolve(null);
  return new Promise((resolve) => {
    setTimeout(() => resolve(null), timeoutMs); // 이미 답했으면 아무 일 없음
    try {
      rt.sendMessage(EXTENSION_ID, message, (reply) => {
        // 받는 쪽 없음 = 설치 안 됨 · 꺼짐. lastError 를 읽어야 크롬이 콘솔에 "Unchecked runtime.lastError" 를 안 띄운다
        if (rt.lastError || reply == null || typeof reply !== "object") {
          resolve(null);
          return;
        }
        resolve(reply as Reply);
      });
    } catch {
      resolve(null); // ID 형식이 틀렸을 때 등 — 없음과 같다
    }
  });
}

/** 확장 상태. 확장이 없으면 null */
export async function getExtensionStatus(): Promise<ExtensionStatus | null> {
  const r = await send({ type: "JIN_STATUS" });
  if (!r || typeof r.loggedIn !== "boolean") return null;
  const recording = typeof r.recording === "boolean" ? r.recording : null;
  return {
    loggedIn: r.loggedIn,
    memberId: r.memberId ?? null,
    version: r.version ?? "",
    recording,
    startedAt: recording && typeof r.startedAt === "number" ? r.startedAt : null,
    notice: typeof r.notice === "boolean" ? r.notice : null,
  };
}

// 기록 시작 · 종료 공통. 답이 없으면 "응답하지 않아요", 거절이면 확장이 준 이유(아는 코드는 문구로 바꿔서) Error
async function recordCommand(type: "JIN_START" | "JIN_STOP"): Promise<RecordingState> {
  const r = await send({ type }, RECORD_TIMEOUT_MS);
  if (!r) throw new Error("확장 프로그램이 응답하지 않아요. 잠시 뒤 다시 시도해 주세요.");
  if (!r.ok || typeof r.recording !== "boolean") {
    if (r.why === "no-notice") throw new NoticeRequiredError();
    const why = r.why ? (WHY_TEXT[r.why] ?? r.why) : null;
    throw new Error(why || (type === "JIN_START" ? "수집을 시작하지 못했어요." : "수집을 종료하지 못했어요."));
  }
  return { recording: r.recording, startedAt: r.recording && typeof r.startedAt === "number" ? r.startedAt : null };
}

/** 확장 기록을 시작한다. 이미 기록 중이면 그 상태 그대로. 실패하면 Error(사용자에게 보여 줄 문구) */
export function startRecording(): Promise<RecordingState> {
  return recordCommand("JIN_START");
}

/** 수집 안내를 확인했다고 확장에 저장한다 (#123, 안내 창 [확인하고 시작]). 실패하면 Error(사용자에게 보여 줄 문구) */
export async function confirmNotice(): Promise<void> {
  const r = await send({ type: "JIN_NOTICE_OK" });
  if (!r) throw new Error("확장 프로그램이 응답하지 않아요. 잠시 뒤 다시 시도해 주세요.");
  if (!r.ok) throw new Error(r.why || "안내 확인을 저장하지 못했어요.");
}

/** 확장 기록을 멈춘다. 이미 멈췄으면 그 상태 그대로. 실패하면 Error(사용자에게 보여 줄 문구) */
export function stopRecording(): Promise<RecordingState> {
  return recordCommand("JIN_STOP");
}

/**
 * 연결 코드를 받아 확장에 넘긴다. 성공하면 확장이 저장한 회원 id.
 * 확장이 없으면 코드를 받기 전에 ExtensionMissingError (1회용 코드를 헛되이 쓰지 않게).
 * 확장이 거절하면 확장이 준 문구(why) 그대로 Error, 답이 없으면 "응답하지 않아요" Error. 코드 발급 실패는 ApiError 그대로.
 */
export async function connectExtension(): Promise<number | null> {
  if (!(await getExtensionStatus())) throw new ExtensionMissingError();
  const { code } = await issueExtensionCode();
  const r = await send({ type: "JIN_CONNECT", code }, CONNECT_TIMEOUT_MS);
  // 방금 상태에는 답했으니 없는 게 아니라 멈춘 것
  if (!r) throw new Error("확장 프로그램이 응답하지 않아요. 잠시 뒤 다시 시도해 주세요.");
  if (!r.ok) throw new Error(r.why || "확장 프로그램이 연결을 거절했어요.");
  return r.memberId ?? null;
}

/**
 * 웹 로그인 회원과 확장을 맞춘다 (개인 화면이 열릴 때). 확장이 로그아웃이거나 다른 회원이면 다시 연결한다.
 * 확장 설치가 늦었거나 확장 토큰이 만료 · 분실된 경우도 이걸로 복구된다.
 * 확장이 없으면 아무것도 안 한다. 실패해도 던지지 않고 콘솔 경고만 — 확장 때문에 웹 화면이 막히면 안 된다.
 */
export async function syncExtension(memberId: number): Promise<void> {
  try {
    const status = await getExtensionStatus();
    if (!status) return;
    if (status.loggedIn && status.memberId === memberId) return;
    await connectExtension();
  } catch (e) {
    if (e instanceof ExtensionMissingError) return;
    console.warn("[JustInNeed] 확장 프로그램 연결 실패:", e instanceof Error ? e.message : e);
  }
}

/** 확장도 로그아웃시킨다. 확장이 없거나 실패해도 웹 로그아웃은 막지 않는다 (답이 없으면 REPLY_TIMEOUT_MS 뒤 넘어간다) */
export async function logoutExtension(): Promise<void> {
  await send({ type: "JIN_LOGOUT" });
}

/** 로그인을 마치면 연결 페이지로 돌아오도록 표시 */
export function markConnectAfterLogin(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(CONNECT_AFTER_LOGIN_KEY, "1");
  } catch {
    /* ignore */
  }
}

/** 표시가 있었으면 true 를 돌려주고 지운다 */
export function consumeConnectAfterLogin(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const marked = sessionStorage.getItem(CONNECT_AFTER_LOGIN_KEY) === "1";
    sessionStorage.removeItem(CONNECT_AFTER_LOGIN_KEY);
    return marked;
  } catch {
    return false;
  }
}
