import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test/render";
import PrivacyPage from "./page";

describe("개인정보처리방침 페이지", () => {
  it("로그인 없이 열리고, 모으는 정보 · 보내는 곳(OpenAI 포함)이 보인다", () => {
    renderApp(<PrivacyPage />, { authed: false });
    expect(screen.getByRole("heading", { level: 1, name: "개인정보처리방침" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "1. 모으는 정보" })).toBeInTheDocument();
    expect(screen.getByText(/api\.justinneed\.xyz/)).toBeInTheDocument();
    expect(screen.getAllByText(/OpenAI/).length).toBeGreaterThan(0);
    // 국외 이전 항목 (받는 자 · 나라 · 보유 기간) 과 시행일
    expect(screen.getByText(/OpenAI OpCo, LLC/)).toBeInTheDocument();
    expect(screen.getByText(/이전 국가: 미국/)).toBeInTheDocument();
    expect(screen.getByText(/최대 30일/)).toBeInTheDocument();
    expect(screen.getByText(/시행일:/)).toBeInTheDocument();
    // 확장 #95 안내 문구와 같은 뜻 — 본문 안 편집 칸에 쓴 글은 기록될 수 있음
    expect(screen.getByText(/편집 칸\(댓글 편집기 · 노션 문서 등\)/)).toBeInTheDocument();
  });
});
