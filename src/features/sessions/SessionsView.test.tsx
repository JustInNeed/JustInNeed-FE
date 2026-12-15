import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SessionsPage from "@/app/(personal)/sessions/page";
import type { SessionListItem, SessionUpdateRequest } from "@/lib/api";
import {
  MANY_TAGS_SESSION,
  SESSION_LIST,
  STATUS_SESSIONS,
  TAG_GROUPS,
  patchedSession,
  sessionById,
} from "@/test/fixtures/sessions";
import { API, SERVER_ERROR, fail, ok, server } from "@/test/msw/server";
import { renderPersonal } from "@/test/render";
import { mockRouter } from "@/test/router";
import { renderSessions, serveSessions, sessionsQuery as q } from "./sessionsViewTestUtils";
import { SessionsView } from "./SessionsView";

const ROME = sessionById(9001);
const FLIGHTS = sessionById(9002);
const FAVORITES = SESSION_LIST.filter((s) => s.isFavorite);
const titles = (list: SessionListItem[]) => list.map((s) => s.title);

/** GET /sessions 로 받은 쿼리 (차례대로) */
let requests: string[];
let groupCalls: number;

beforeEach(() => {
  groupCalls = 0;
  requests = serveSessions(SESSION_LIST);
  server.use(
    http.get(`${API}/tag-groups`, () => {
      groupCalls += 1;
      return ok(TAG_GROUPS);
    }),
  );
});

/** 보이는 카드 제목 (카드마다 h3 하나) */
const cardTitles = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);

const card = (title: string) => screen.getByRole("heading", { level: 3, name: title }).closest<HTMLElement>(".card")!;

const starOf = (title: string) => within(card(title)).getByRole("button", { name: "즐겨찾기" });

/** 별 아이콘이 채워져 있는지 (starFilled 만 fill=currentColor) */
const isFilled = (el: HTMLElement) => el.querySelector("path")?.getAttribute("fill") === "currentColor";

/** 머리말의 '즐겨찾기' 필터 버튼 (카드의 별 버튼은 글자가 없다) */
const favFilter = () => screen.getByText("즐겨찾기", { selector: "button" });

const END = "모든 기록을 확인했습니다.";

describe("세션 목록 — 불러오기", () => {
  it("[X-SES-03 S1] 불러오는 동안 안내가 보이고, 받아 오면 카드가 보인다", async () => {
    renderSessions();
    expect(screen.getByText("불러오는 중…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 3, name: ROME.title })).toBeInTheDocument();
    expect(screen.queryByText("불러오는 중…")).not.toBeInTheDocument();
    expect(requests).toEqual([q(0)]);
    expect(groupCalls).toBe(1);
  });

  it("세션 목록 라우트도 같은 화면을 그린다", async () => {
    renderPersonal(<SessionsPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "세션 목록" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 3, name: ROME.title })).toBeInTheDocument();
  });

  it("머리말에는 제목만 있고 설명글(세션 · 즐겨찾기 · 그룹 개수)은 없다 (QA-013)", async () => {
    renderSessions();
    expect(await screen.findByRole("heading", { level: 3, name: ROME.title })).toBeInTheDocument();
    expect(screen.queryByText(/개 세션 · .*개 즐겨찾기/)).not.toBeInTheDocument();
  });

  it("[X-SES-03 S3] 세션이 하나도 없으면 빈 상태 안내가 보인다", async () => {
    serveSessions([]);
    renderSessions();
    expect(await screen.findByText("아직 세션이 없습니다")).toBeInTheDocument();
    expect(screen.getByText("확장 프로그램으로 웹 탐색을 수집하면 세션이 여기에 쌓여요.")).toBeInTheDocument();
    expect(screen.queryByText(END)).not.toBeInTheDocument();
  });

  it("[X-SES-03 S2] 목록을 못 불러오면 서버 메시지와 다시 시도 버튼이 보이고, 다시 시도하면 0페이지부터 다시 받는다", async () => {
    server.use(http.get(`${API}/sessions`, () => fail(500, SERVER_ERROR), { once: true }));
    const { user } = renderSessions();
    expect(await screen.findByRole("alert")).toHaveTextContent(SERVER_ERROR);

    await user.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByRole("heading", { level: 3, name: ROME.title })).toBeInTheDocument();
    expect(requests).toEqual([q(0)]);
  });
});

describe("세션 목록 — 카드", () => {
  it("[REC-1 S2·S3] [X-SES-01 S4] 카드에 제목 · 걸린 시간 · URL 수 · 날짜 · 해시태그가 보인다", async () => {
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    const rome = within(card(ROME.title));
    expect(rome.getByText("1시간 34분")).toBeInTheDocument();
    expect(rome.getByText("18개 URL")).toBeInTheDocument();
    expect(rome.getByText("2026-04-26")).toBeInTheDocument();
    expect(rome.getAllByText(/^#/).map((b) => b.textContent)).toEqual([
      "# 로마",
      "# 콜로세움",
      "# 바티칸",
      "# 먹거리",
    ]);
    expect(within(card(FLIGHTS.title)).getByText("1시간 19분")).toBeInTheDocument();
    expect(within(card("유레일패스 vs 개별 구매")).getByText("39분")).toBeInTheDocument();
  });

  it("[REC-1 S3] [X-SES-01 S4] 해시태그가 4개를 넘으면 앞의 4개만 보인다", async () => {
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: MANY_TAGS_SESSION.title });
    const chips = Array.from(card(MANY_TAGS_SESSION.title).querySelectorAll(".chip"));
    expect(chips.map((b) => b.textContent)).toEqual(["# 리스본", "# 포르투", "# 에그타르트", "# 트램"]);
  });

  it("아직 분석 중인 세션은 걸린 시간 대신 '분석 중' 이 보인다", async () => {
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: "빈 클래식 공연 예매" });
    expect(within(card("빈 클래식 공연 예매")).getByText("분석 중")).toBeInTheDocument();
  });

  it("즐겨찾기한 세션은 별이 채워져 있다", async () => {
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    expect(isFilled(starOf(ROME.title))).toBe(true);
    expect(isFilled(starOf(FLIGHTS.title))).toBe(false);
  });

  it("[REC-10-3 S1] 별 · 머리말 보기 버튼은 켜짐 상태를 aria-pressed 로 알린다 (QA-039)", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    expect(starOf(ROME.title)).toHaveAttribute("aria-pressed", "true");
    expect(starOf(FLIGHTS.title)).toHaveAttribute("aria-pressed", "false");

    expect(favFilter()).toHaveAttribute("aria-pressed", "false");
    await user.click(favFilter());
    expect(favFilter()).toHaveAttribute("aria-pressed", "true");

    const groupBtn = screen.getByText("해시태그", { selector: "button" });
    expect(groupBtn).toHaveAttribute("aria-pressed", "false");
    await user.click(groupBtn);
    expect(groupBtn).toHaveAttribute("aria-pressed", "true");
    expect(favFilter()).toHaveAttribute("aria-pressed", "false");
  });

  it("카드를 누르면 그 세션 상세로 이동한다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: FLIGHTS.title });
    await user.click(card(FLIGHTS.title));
    expect(mockRouter.push).toHaveBeenCalledWith("/sessions/9002");
  });

  it("카드에 포커스를 두고 Enter 나 Space 를 누르면 상세로 이동한다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    card(ROME.title).focus();
    await user.keyboard("{Enter}");
    expect(mockRouter.push).toHaveBeenLastCalledWith("/sessions/9001");

    card(FLIGHTS.title).focus();
    await user.keyboard(" ");
    expect(mockRouter.push).toHaveBeenLastCalledWith("/sessions/9002");
    expect(mockRouter.push).toHaveBeenCalledTimes(2);
  });

  it("Tab 으로 카드에 갈 수 있다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    // 머리말 버튼 2개 다음이 첫 카드
    await user.tab();
    await user.tab();
    await user.tab();
    expect(card(ROME.title)).toHaveFocus();
  });
});

describe("세션 목록 — 상태별 카드", () => {
  // 수집 중 · 분석 대기(종료 전) · 분석 중 · 분석 실패 — 뒤의 둘은 종료 시각이 있어도 걸린 시간 대신 상태를 보인다
  const LOCKED = [
    { label: "수집 중", session: STATUS_SESSIONS[0], duration: null },
    { label: "분석 대기", session: STATUS_SESSIONS[1], duration: null },
    { label: "분석 중", session: STATUS_SESSIONS[2], duration: "41분" },
  ];
  const FAILED = { label: "분석 실패", session: STATUS_SESSIONS[3], duration: "35분" };

  beforeEach(() => {
    requests = serveSessions(STATUS_SESSIONS);
  });

  it.each([...LOCKED, FAILED])("[X-SES-01 S1] $label 세션 카드는 걸린 시간 자리에 상태가 보이고 URL 개수는 숨긴다", async ({ label, session, duration }) => {
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: session.title });
    const c = within(card(session.title));
    expect(c.getByText(label)).toBeInTheDocument();
    if (duration) expect(c.queryByText(duration)).not.toBeInTheDocument();
    expect(c.queryByText(`${session.pageCount}개 URL`)).not.toBeInTheDocument();
    expect(c.getByText(session.startedAt.slice(0, 10))).toBeInTheDocument();
  });

  it.each(LOCKED)("[X-SES-01 S2·R1] $label 세션 카드는 눌러도 · Enter · Space 를 눌러도 상세로 이동하지 않는다", async ({ session }) => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: session.title });
    const c = card(session.title);
    expect(c).toHaveAttribute("aria-disabled", "true");
    expect(c).not.toHaveAttribute("role");
    expect(c).not.toHaveAttribute("tabindex");

    await user.click(c);
    fireEvent.keyDown(c, { key: "Enter" });
    fireEvent.keyDown(c, { key: " " });
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("[X-SES-01 S3] 분석 실패 세션 카드는 재분석하러 들어갈 수 있게 눌러서 · Enter · Space 로 상세로 이동한다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: FAILED.session.title });
    const c = card(FAILED.session.title);
    expect(c).toHaveAttribute("role", "button");
    expect(c).toHaveAttribute("tabindex", "0");
    expect(c).not.toHaveAttribute("aria-disabled");
    expect(c).not.toHaveClass("locked");

    await user.click(c);
    fireEvent.keyDown(c, { key: "Enter" });
    fireEvent.keyDown(c, { key: " " });
    expect(mockRouter.push.mock.calls).toEqual([["/sessions/9104"], ["/sessions/9104"], ["/sessions/9104"]]);
  });

  it("[X-SES-01 S2] Tab 으로 갈 때 진행 중 카드는 건너뛰고 그 카드의 별 버튼으로 간다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: STATUS_SESSIONS[0].title });
    // 머리말 버튼 2개 다음 — 첫 카드(수집 중) 자체가 아니라 별 버튼
    await user.tab();
    await user.tab();
    await user.tab();
    expect(starOf(STATUS_SESSIONS[0].title)).toHaveFocus();
  });

  it("분석 실패 세션 카드도 별은 그대로 동작한다", async () => {
    const patches: unknown[] = [];
    server.use(
      http.patch(`${API}/sessions/:id`, async ({ request, params }) => {
        patches.push([params.id, await request.json()]);
        return ok(null);
      }),
    );
    const failed = STATUS_SESSIONS[3];
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: failed.title });

    await user.click(starOf(failed.title));
    expect(isFilled(starOf(failed.title))).toBe(false);
    await waitFor(() => expect(patches).toEqual([["9104", { isFavorite: false }]]));
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("[X-SES-01 S4] 같은 목록의 분석 완료 세션 카드는 걸린 시간 · URL 수가 보이고 누르면 상세로 이동한다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    const rome = card(ROME.title);
    expect(within(rome).getByText("1시간 34분")).toBeInTheDocument();
    expect(within(rome).getByText("18개 URL")).toBeInTheDocument();
    expect(rome).toHaveAttribute("role", "button");
    expect(rome).not.toHaveAttribute("aria-disabled");

    await user.click(rome);
    expect(mockRouter.push).toHaveBeenCalledWith("/sessions/9001");
  });
});

describe("세션 목록 — 즐겨찾기 별", () => {
  function onPatch(respond: (id: number, body: SessionUpdateRequest) => Response | Promise<Response>) {
    const patches: { id: number; body: SessionUpdateRequest }[] = [];
    server.use(
      http.patch(`${API}/sessions/:id`, async ({ request, params }) => {
        const id = Number(params.id);
        const body = (await request.json()) as SessionUpdateRequest;
        patches.push({ id, body });
        return respond(id, body);
      }),
    );
    return patches;
  }

  it("[REC-11 S1] 별을 누르면 바로 채워지고 PATCH /sessions/{id} 에 { isFavorite: true } 를 보낸다", async () => {
    const patches = onPatch((id, body) => ok(patchedSession(id, body)));
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: FLIGHTS.title });

    await user.click(starOf(FLIGHTS.title));
    expect(isFilled(starOf(FLIGHTS.title))).toBe(true);
    await waitFor(() => expect(patches).toEqual([{ id: 9002, body: { isFavorite: true } }]));
    // 별을 눌러도 카드가 열리지 않는다
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("[REC-11 S1] 별을 끄면 바로 비워진다", async () => {
    onPatch((id, body) => ok(patchedSession(id, body)));
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });

    await user.click(starOf(ROME.title));
    expect(isFilled(starOf(ROME.title))).toBe(false);
  });

  it("즐겨찾기를 바꾸면 그룹 보기의 즐겨찾기 표시도 맞추려고 그룹을 다시 불러온다", async () => {
    onPatch((id, body) => ok(patchedSession(id, body)));
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });

    await user.click(starOf(ROME.title));
    await waitFor(() => expect(groupCalls).toBe(2));
    expect(isFilled(starOf(ROME.title))).toBe(false);
  });

  it("별 버튼에서 Enter 를 누르면 카드는 열리지 않고 즐겨찾기만 바뀐다", async () => {
    const patches = onPatch((id, body) => ok(patchedSession(id, body)));
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: FLIGHTS.title });

    starOf(FLIGHTS.title).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(patches).toEqual([{ id: 9002, body: { isFavorite: true } }]));
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("[REC-11 R1] 서버가 실패하면 별을 원래대로 되돌리고 서버 메시지를 토스트로 띄운다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    onPatch(async () => {
      await gate;
      return fail(500, SERVER_ERROR);
    });
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: FLIGHTS.title });

    await user.click(starOf(FLIGHTS.title));
    expect(isFilled(starOf(FLIGHTS.title))).toBe(true); // 응답 전 — 낙관적 반영
    release();

    expect(await screen.findByText(SERVER_ERROR)).toBeInTheDocument();
    expect(isFilled(starOf(FLIGHTS.title))).toBe(false);
    expect(groupCalls).toBe(1); // 실패하면 그룹은 다시 부르지 않는다
  });

  it("[REC-11 S1] 그룹 보기에서 아직 목록에 안 불러온 세션의 별을 눌러도 바로 채워지고 PATCH 를 보낸다", async () => {
    const patches = onPatch(() => ok(null));
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    await user.click(screen.getByRole("button", { name: "해시태그" }));

    // 9025 는 25번째 세션이라 목록 0페이지에는 없고 # 예산 그룹에만 있다
    const exchange = sessionById(9025);
    expect(requests).toEqual([q(0)]);
    await user.click(starOf(exchange.title));
    expect(isFilled(starOf(exchange.title))).toBe(true);
    await waitFor(() => expect(patches).toEqual([{ id: 9025, body: { isFavorite: true } }]));
  });

  it("[REC-11 S1] 목록에서 별을 끄면 그룹 보기의 같은 세션 카드도 바로 비워진다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    onPatch(async (id, body) => {
      await gate;
      return ok(patchedSession(id, body));
    });
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });

    await user.click(starOf(ROME.title));
    expect(isFilled(starOf(ROME.title))).toBe(false);

    // 응답 전에 그룹 보기로 — # 로마 그룹의 같은 카드도 이미 비워져 있다
    await user.click(screen.getByRole("button", { name: "해시태그" }));
    expect(isFilled(starOf(ROME.title))).toBe(false);
    expect(starOf(ROME.title)).toHaveAttribute("aria-pressed", "false");
    release();
  });
});

describe("세션 목록 — 카드 배치 (#105)", () => {
  /** 열마다 담긴 카드 제목 */
  const columnTitles = (container: HTMLElement) =>
    [...container.querySelectorAll(".grid > .column")].map((col) =>
      [...col.querySelectorAll("h3")].map((h) => h.textContent),
    );
  /** i번째 세션이 i % n 번째 열에 오도록 나눈 기대값 */
  const splitInto = (list: SessionListItem[], n: number) =>
    Array.from({ length: n }, (_, col) => titles(list.filter((_, i) => i % n === col)));

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("[#105 S1·S2] 폭에 들어가는 만큼 열을 만들고, 최신순 카드를 왼쪽 열부터 한 장씩 차례로 담는다", async () => {
    // jsdom 은 레이아웃이 없어 목록 폭을 직접 준다 — 1100px 이면 320px 카드 3열
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("grid") ? 1100 : 0;
    });
    const { container } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    // 첫 화면은 1열로 그린 뒤 폭을 재서 열을 늘린다 — 열이 정해질 때까지 기다린다 (#136)
    await waitFor(() => expect(columnTitles(container)).toEqual(splitInto(SESSION_LIST.slice(0, 10), 3)));
  });

  it("[#105 S3] 좁은 화면은 한 열이다", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("grid") ? 375 : 0;
    });
    const { container } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    expect(columnTitles(container)).toEqual([titles(SESSION_LIST.slice(0, 10))]);
  });

  it("[#105 R1] 다음 페이지를 붙여도 이미 보이던 카드의 열은 그대로다", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("grid") ? 1100 : 0;
    });
    const { container, scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    // 1열에서 3열로 바뀌기 전의 배치를 기준으로 삼지 않도록 열이 정해질 때까지 기다린다 (#136)
    await waitFor(() => expect(columnTitles(container)).toHaveLength(3));
    const before = columnTitles(container);

    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    const after = columnTitles(container);
    before.forEach((col, i) => expect(after[i].slice(0, col.length)).toEqual(col));
    expect(after).toEqual(splitInto(SESSION_LIST.slice(0, 20), 3));
  });

  /** 스크롤 영역 크기 — 보이는 높이는 height(), 내용 높이는 가장 긴 열의 카드 수 × 100px */
  const sizeBody = (container: HTMLElement, height: () => number) => {
    const body = container.querySelector<HTMLElement>(".body")!;
    const tallest = () =>
      Math.max(0, ...[...body.querySelectorAll(".grid > .column")].map((col) => col.querySelectorAll(".card").length));
    Object.defineProperties(body, {
      clientHeight: { configurable: true, get: height },
      scrollHeight: { configurable: true, get: () => Math.max(height(), tallest() * 100) },
      scrollTop: { configurable: true, get: () => 0 },
    });
  };

  it("[#125 S1] 첫 10개가 여러 열로 나뉘어 화면 안에 다 들어가면 다음 페이지를 이어서 받는다", async () => {
    // 700px 이면 2열. 1열일 땐 1000px 로 화면(600px)을 넘지만, 2열이 되면 500px 로 화면 안에 다 들어가 스크롤이 없다
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("grid") ? 700 : 0;
    });
    const view = renderPersonal(<SessionsView />);
    sizeBody(view.container, () => 600);

    // 20장이면 2열 1000px 로 화면을 넘으니 거기서 멈춘다
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    expect(requests).toEqual([q(0), q(1)]);
  });

  it("[#125 S2] 창을 키워 목록 영역이 커지면 다음 페이지를 이어서 받는다", async () => {
    const resizeCallbacks: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: ResizeObserverCallback) {
          resizeCallbacks.push(cb);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("grid") ? 375 : 0;
    });
    let height = 500;
    const view = renderPersonal(<SessionsView />);
    sizeBody(view.container, () => height);

    // 1열 10장 1000px · 보이는 높이 500px — 아직 화면을 넘으니 더 받지 않는다
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    expect(cardTitles()).toHaveLength(10);
    expect(requests).toEqual([q(0)]);

    // 창을 키워 보이는 높이가 1200px 이 되면 스크롤 80% 지점을 넘은 셈이라 다음 페이지를 받는다
    height = 1200;
    const entry = { contentRect: { width: 375, height } } as ResizeObserverEntry;
    resizeCallbacks.forEach((cb) => cb([entry], {} as ResizeObserver));
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    expect(requests).toEqual([q(0), q(1)]);
  });
});

describe("세션 목록 — 무한 스크롤", () => {
  it("[REC-10-1 S2·S4] 처음엔 0페이지 10개만 받고, 스크롤이 80% 를 넘으면 다음 페이지를 받아 이어 붙인다", async () => {
    const { scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    expect(cardTitles()).toEqual(titles(SESSION_LIST.slice(0, 10)));
    expect(requests).toEqual([q(0)]);
    expect(screen.queryByText(END)).not.toBeInTheDocument();

    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    expect(cardTitles()).toEqual(titles(SESSION_LIST.slice(0, 20)));
    expect(requests).toEqual([q(0), q(1)]);
    expect(screen.queryByText(END)).not.toBeInTheDocument();

    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toHaveLength(25));
    expect(requests).toEqual([q(0), q(1), q(2)]);
    expect(screen.getByText(END)).toBeInTheDocument();
  });

  it("[REC-10-1 S4] 마지막 페이지를 받은 뒤에는 스크롤해도 더 요청하지 않는다", async () => {
    const { scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    scroll.toBottom();
    await screen.findByText(END);

    scroll.toTop();
    scroll.toBottom();
    expect(requests).toEqual([q(0), q(1), q(2)]);
  });

  it("끝 안내는 카드 수가 아니라 hasNext 로 정한다", async () => {
    server.use(
      http.get(`${API}/sessions`, () =>
        ok({ sessions: SESSION_LIST.slice(0, 10), hasNext: false, totalCount: 10, favoriteCount: 5 }),
      ),
    );
    const { scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    expect(screen.getByText(END)).toBeInTheDocument();

    scroll.toBottom();
    expect(cardTitles()).toHaveLength(10);
    expect(requests).toEqual([]); // 덮어쓴 응답만 썼고 다음 페이지는 요청하지 않았다
  });

  it("[REC-10-1 S6] 끝 안내에 이어서 내 전체 세션 · 즐겨찾기 · 그룹 개수를 보여 준다 (REC-10-1)", async () => {
    server.use(
      http.get(`${API}/sessions`, () =>
        ok({ sessions: SESSION_LIST.slice(0, 10), hasNext: false, totalCount: 42, favoriteCount: 7 }),
      ),
    );
    renderSessions();
    await screen.findByText(END);
    expect(await screen.findByText(`전체 42개 세션 · 7개 즐겨찾기 · ${TAG_GROUPS.length}개 그룹`)).toBeInTheDocument();
  });

  it("별을 켜면 끝 안내의 즐겨찾기 개수가 바로 늘고, 저장에 실패하면 되돌린다", async () => {
    const list = SESSION_LIST.slice(0, 10);
    const target = list.find((s) => !s.isFavorite)!;
    const favorites = list.filter((s) => s.isFavorite).length;
    const countText = (n: number) => `전체 10개 세션 · ${n}개 즐겨찾기 · ${TAG_GROUPS.length}개 그룹`;
    let failNext = false;
    server.use(
      http.get(`${API}/sessions`, () =>
        ok({ sessions: list, hasNext: false, totalCount: 10, favoriteCount: favorites }),
      ),
      http.patch(`${API}/sessions/:id`, () => (failNext ? fail(500, SERVER_ERROR) : ok(null))),
    );
    const { user } = renderSessions();
    await screen.findByText(countText(favorites));

    await user.click(starOf(target.title));
    expect(screen.getByText(countText(favorites + 1))).toBeInTheDocument();

    // 다시 눌러 끄는 저장이 실패하면 별과 개수가 모두 켠 상태로 돌아온다
    failNext = true;
    await user.click(starOf(target.title));
    await waitFor(() => expect(isFilled(starOf(target.title))).toBe(true));
    expect(screen.getByText(countText(favorites + 1))).toBeInTheDocument();
  });

  it("스크롤이 80% 지점에 못 미치면 다음 페이지를 요청하지 않는다", async () => {
    const { scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    scroll.body.scrollTop = 200; // 200 + 500 < 1000 * 0.8
    fireEvent.scroll(scroll.body);
    expect(cardTitles()).toHaveLength(10);
    expect(requests).toEqual([q(0)]);
  });

  it("[REC-10-1 S4·R1] 다음 페이지를 받는 동안엔 계속 스크롤해도 한 번만 요청하고, 아래에 불러오는 중 안내가 보인다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let page1 = 0;
    // 1페이지만 잡아 뒀다가 serveSessions 로 넘긴다
    server.use(
      http.get(`${API}/sessions`, async ({ request }) => {
        if (new URL(request.url).searchParams.get("page") !== "1") return;
        page1 += 1;
        await gate;
      }),
    );
    const { scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });

    scroll.toBottom();
    scroll.toTop();
    scroll.toBottom();
    scroll.toBottom();
    expect(await screen.findByText("불러오는 중…")).toBeInTheDocument();
    expect(page1).toBe(1);

    release();
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    expect(screen.queryByText("불러오는 중…")).not.toBeInTheDocument();
    expect(page1).toBe(1);
    expect(requests).toEqual([q(0), q(1)]);
  });

  it("[REC-10-1 S5] 다음 페이지를 못 불러오면 토스트를 띄우고, 다시 스크롤하면 다시 요청한다", async () => {
    let failed = 0;
    server.use(
      http.get(`${API}/sessions`, ({ request }) => {
        if (failed > 0 || new URL(request.url).searchParams.get("page") !== "1") return;
        failed += 1;
        return fail(500, SERVER_ERROR);
      }),
    );
    const { scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });

    scroll.toBottom();
    expect(await screen.findByText(SERVER_ERROR)).toBeInTheDocument();
    expect(cardTitles()).toHaveLength(10);
    expect(screen.queryByText(END)).not.toBeInTheDocument();
    expect(screen.queryByText("불러오는 중…")).not.toBeInTheDocument();

    scroll.toTop();
    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    expect(failed).toBe(1);
    expect(requests).toEqual([q(0), q(1)]);
  });

  it("세션이 10개 이하면 처음부터 끝 안내가 보이고 더 요청하지 않는다", async () => {
    requests = serveSessions(SESSION_LIST.slice(0, 7));
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    expect(cardTitles()).toHaveLength(7);
    expect(screen.getByText(END)).toBeInTheDocument();
    expect(requests).toEqual([q(0)]);
  });

  it("[REC-10-1 S3] 첫 10개가 화면을 다 못 채우면 스크롤이 생길 때까지 다음 페이지를 이어서 받는다", async () => {
    const view = renderPersonal(<SessionsView />);
    const body = view.container.querySelector<HTMLElement>(".body")!;
    // 보이는 높이가 카드 15장(1500px) 정도로 크면 → 20장까지 받아야 스크롤이 생긴다
    Object.defineProperties(body, {
      clientHeight: { configurable: true, get: () => 1500 },
      scrollHeight: { configurable: true, get: () => body.querySelectorAll(".grid .card").length * 100 },
      scrollTop: { configurable: true, get: () => 0 },
    });
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    expect(requests).toEqual([q(0), q(1)]);
  });
});

describe("세션 목록 — 즐겨찾기 보기", () => {
  it("[REC-10-3 S1] 즐겨찾기를 켜면 favorite=true 로 0페이지부터 다시 받고, 버튼이 눌린 상태가 된다", async () => {
    const { user, scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });

    await user.click(favFilter());
    expect(favFilter()).toHaveClass("active");
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));
    expect(requests).toEqual([q(0), q(0, true)]);

    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES)));
    expect(requests).toEqual([q(0), q(0, true), q(1, true)]);
    expect(screen.getByText(END)).toBeInTheDocument();
  });

  it("스크롤로 20개까지 본 뒤 즐겨찾기를 켜면 다시 0페이지 10개부터 보인다", async () => {
    const { user, scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toHaveLength(20));
    scroll.toTop();

    await user.click(favFilter());
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));
    expect(requests).toEqual([q(0), q(1), q(0, true)]);
  });

  it("[REC-10-3 S1] 즐겨찾기를 다시 끄면 전체 목록을 0페이지부터 다시 받는다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    await user.click(favFilter());
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));

    await user.click(favFilter());
    expect(favFilter()).not.toHaveClass("active");
    await waitFor(() => expect(cardTitles()).toEqual(titles(SESSION_LIST.slice(0, 10))));
    expect(requests).toEqual([q(0), q(0, true), q(0)]);
  });

  it("[REC-10-3 S3] 즐겨찾기한 세션이 없으면 별을 눌러 보라고 안내한다", async () => {
    const none: SessionListItem[] = SESSION_LIST.map((s) => ({ ...s, isFavorite: false }));
    serveSessions(none);
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });

    await user.click(favFilter());
    expect(await screen.findByText("즐겨찾기한 세션이 없습니다")).toBeInTheDocument();
    expect(screen.getByText("세션 카드의 별을 눌러 즐겨찾기에 추가해보세요.")).toBeInTheDocument();
  });

  it("[REC-10-3 S2] [REC-10-1 S2] 즐겨찾기 보기에서 별을 끄면 카드가 빠지고, 다음 페이지로 당겨진 세션도 빠짐없이 받는다", async () => {
    // 서버 상태 — PATCH 를 반영한다
    let db = SESSION_LIST;
    requests = serveSessions(() => db);
    const patched: number[] = [];
    server.use(
      http.patch(`${API}/sessions/:id`, async ({ request, params }) => {
        const id = Number(params.id);
        const body = (await request.json()) as SessionUpdateRequest;
        db = db.map((s) => (s.id === id ? { ...s, ...body } : s));
        patched.push(id);
        return ok(null);
      }),
    );
    const { user, scroll } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    await user.click(favFilter());
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));

    await user.click(starOf(ROME.title));
    expect(screen.queryByRole("heading", { level: 3, name: ROME.title })).not.toBeInTheDocument();
    await waitFor(() => expect(patched).toEqual([ROME.id]));

    // 서버 즐겨찾기가 한 칸 당겨져 11번째가 0페이지 끝으로 왔다 → 0페이지를 다시 받아 겹치는 건 거른다
    scroll.toBottom();
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(1))));
    expect(requests).toEqual([q(0), q(0, true), q(0, true)]);
    expect(screen.getByText(END)).toBeInTheDocument();
  });

  it("[REC-10-3 S2] 즐겨찾기 보기에서 별을 끈 저장이 실패하면 빠졌던 카드가 되살아난다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    server.use(
      http.patch(`${API}/sessions/:id`, async () => {
        await gate;
        return fail(500, SERVER_ERROR);
      }),
    );
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    await user.click(favFilter());
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));

    await user.click(starOf(ROME.title));
    expect(screen.queryByRole("heading", { level: 3, name: ROME.title })).not.toBeInTheDocument();
    release();

    expect(await screen.findByText(SERVER_ERROR)).toBeInTheDocument();
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));
    expect(isFilled(starOf(ROME.title))).toBe(true);
  });

  it("[REC-10-3 R1] 즐겨찾기로 바꾸기 전에 보낸 전체 목록 요청이 늦게 와도 새 목록에 섞이지 않는다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    // 처음의 전체 0페이지만 잡아 뒀다가 serveSessions 로 넘긴다
    server.use(
      http.get(`${API}/sessions`, async ({ request }) => {
        if (new URL(request.url).searchParams.get("favorite") !== "false") return;
        await gate;
      }),
    );
    const { user } = renderSessions();
    await user.click(favFilter());
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));

    release();
    await waitFor(() => expect(requests).toEqual([q(0, true), q(0)]));
    // 늦게 온 전체 목록 응답은 버린다
    await new Promise((r) => setTimeout(r, 30));
    expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10)));
    expect(favFilter()).toHaveAttribute("aria-pressed", "true");
  });
});

describe("세션 목록 — 해시태그(그룹) 보기 전환", () => {
  const sectionHeads = () =>
    Array.from(document.querySelectorAll<HTMLElement>(".groupTags")).map((el) =>
      Array.from(el.querySelectorAll(".chip"), (c) => c.textContent),
    );

  it("[REC-10-2 S1] 해시태그를 누르면 그룹 보기로 바뀌고, 다시 누르면 목록으로 돌아온다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    const toggle = screen.getByRole("button", { name: "해시태그" });

    await user.click(toggle);
    expect(toggle).toHaveClass("active");
    expect(sectionHeads()).toEqual([["# 로마", "# 콜로세움"], ["# 항공권", "# 예산"], ["# React", "# TypeScript"]]);
    expect(screen.queryByText(END)).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).not.toHaveClass("active");
    expect(sectionHeads()).toEqual([]);
    expect(cardTitles()).toHaveLength(10);
    // 보기만 바꿨으니 목록을 다시 받지 않는다
    expect(requests).toEqual([q(0)]);
  });

  it("즐겨찾기를 켠 채 그룹 보기로 가면 그룹마다 즐겨찾기한 세션만 남는다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    await user.click(favFilter());
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));
    await user.click(screen.getByRole("button", { name: "해시태그" }));

    // 그룹 보기에서는 즐겨찾기 버튼이 눌린 표시가 꺼진다
    expect(favFilter()).not.toHaveClass("active");
    const counts = Array.from(document.querySelectorAll(".groupCount")).map((el) => el.textContent);
    expect(counts).toEqual(["1개 세션", "1개 세션", "0개 세션"]);
  });

  it("그룹 보기에서 즐겨찾기를 누르면 목록 보기로 돌아와 즐겨찾기를 받는다", async () => {
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: ROME.title });
    await user.click(screen.getByRole("button", { name: "해시태그" }));

    await user.click(favFilter());
    expect(favFilter()).toHaveClass("active");
    expect(screen.getByRole("button", { name: "해시태그" })).not.toHaveClass("active");
    await waitFor(() => expect(cardTitles()).toEqual(titles(FAVORITES.slice(0, 10))));
    expect(requests).toEqual([q(0), q(0, true)]);
  });
});

describe("분석 중 세션 자동 새로고침 (QA-015)", () => {
  const analyzing: SessionListItem = {
    id: 9301,
    title: "분석 중인 세션",
    startedAt: "2026-04-28T10:00:00",
    endedAt: "2026-04-28T10:30:00",
    pageCount: 3,
    status: "ANALYZING",
    isFavorite: false,
    isPublic: false,
    tags: [],
  };
  const done: SessionListItem = { ...analyzing, status: "COMPLETED", tags: ["라멘"] };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("[X-SES-05 S1·R2] 분석 중 세션이 있으면 5초마다 다시 받아, 분석이 끝나면 카드가 완료 상태로 바뀐다", async () => {
    let list = [analyzing];
    const requests = serveSessions(() => list);
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: analyzing.title });
    expect(within(card(analyzing.title)).getByText("분석 중")).toBeInTheDocument();
    expect(requests).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(5000);
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(within(card(analyzing.title)).getByText("분석 중")).toBeInTheDocument();

    list = [done];
    await vi.advanceTimersByTimeAsync(5000);
    await waitFor(() => expect(within(card(done.title)).getByText("# 라멘")).toBeInTheDocument());
    expect(within(card(done.title)).queryByText("분석 중")).not.toBeInTheDocument();

    // 분석 중 세션이 없어지면 더 받지 않는다
    const after = requests.length;
    await vi.advanceTimersByTimeAsync(15000);
    expect(requests).toHaveLength(after);
  });

  it("[X-SES-05 S2] 그사이 새로 등록된 세션은 목록 맨 앞에 붙는다", async () => {
    const newcomer: SessionListItem = { ...analyzing, id: 9302, title: "방금 끝난 세션", status: "READY" };
    let list = [analyzing];
    serveSessions(() => list);
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: analyzing.title });

    list = [newcomer, analyzing];
    await vi.advanceTimersByTimeAsync(5000);
    await screen.findByRole("heading", { level: 3, name: newcomer.title });
    expect(cardTitles().slice(0, 2)).toEqual([newcomer.title, analyzing.title]);
  });

  it("[X-SES-05 R2] 완료된 세션만 있으면 다시 받지 않는다", async () => {
    const requests = serveSessions([done]);
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: done.title });
    await vi.advanceTimersByTimeAsync(15000);
    expect(requests).toHaveLength(1);
  });

  it("[X-SES-05 S3] 그룹 보기에서도 분석이 끝나면 해시태그 그룹을 다시 받는다", async () => {
    let list = [analyzing];
    serveSessions(() => list);
    const { user } = renderSessions();
    await screen.findByRole("heading", { level: 3, name: analyzing.title });
    await user.click(screen.getByRole("button", { name: "해시태그" }));
    expect(groupCalls).toBe(1);

    list = [done];
    await vi.advanceTimersByTimeAsync(5000);
    // 화면 변화가 없어 waitFor 대신 vi.waitFor 로 기다린다
    await vi.waitFor(() => expect(groupCalls).toBe(2));
  });

  it("[X-SES-05 R1] 브라우저 탭이 숨겨져 있으면 5초가 지나도 요청하지 않는다", async () => {
    const requests = serveSessions([analyzing]);
    renderSessions();
    await screen.findByRole("heading", { level: 3, name: analyzing.title });

    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    try {
      await vi.advanceTimersByTimeAsync(15000);
      expect(requests).toHaveLength(1);
    } finally {
      delete (document as { hidden?: boolean }).hidden;
    }

    // 다시 보이면 다음 주기에 요청한다
    await vi.advanceTimersByTimeAsync(5000);
    await vi.waitFor(() => expect(requests).toHaveLength(2));
  });
});
