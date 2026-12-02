"use client";

// 첫 수집 전 안내 창 (#123). 확장이 수집 안내 확인 전이면 [수집 시작]이 이 창을 연다.
// 내용은 확장 팝업의 안내 카드(확장 레포 service/popup.html v-notice) · /privacy 와 같은 항목 — 바꾸면 셋을 같이.
import Link from "next/link";
import { Button } from "@/components/ui";
import styles from "./RecordNoticeModal.module.css";

export interface RecordNoticeModalProps {
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function RecordNoticeModal({ busy = false, error = null, onClose, onConfirm }: RecordNoticeModalProps) {
  return (
    <div
      className={styles.overlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="record-notice-title" className={styles.modal}>
        <h2 id="record-notice-title" className={styles.title}>
          수집하기 전에 확인해 주세요
        </h2>
        <section>
          <h3 className={styles.h3}>[수집 시작]을 누르면 모으는 것</h3>
          <ul className={styles.list}>
            <li>읽은 페이지의 주소 · 제목 · 직전 페이지 주소, 검색해서 왔으면 그 검색어</li>
            <li>읽은 페이지의 본문(문단 단위)과 그중 어느 부분이 화면에 보였는지 — 화면 밖 문단도 포함될 수 있어요</li>
            <li>스크롤 위치, 마우스 커서 위치와 움직임</li>
            <li>선택하거나 복사한 글</li>
            <li>탭 · 창을 오간 시각</li>
          </ul>
        </section>
        <section>
          <h3 className={styles.h3}>쓰는 곳</h3>
          <ul className={styles.list}>
            <li>30초마다 JustInNeed 서버로 보내, 오래 · 집중해서 읽은 부분을 골라 요약 · 마인드맵을 만들어요.</li>
            <li>요약할 때 골라낸 본문 글 · 제목 · 검색어를 OpenAI(GPT)에 보내요.</li>
          </ul>
        </section>
        <section>
          <h3 className={styles.h3}>알아 둘 것</h3>
          <ul className={styles.list}>
            <li>종료하기 전까지 다른 탭 · 다른 사이트로 옮겨도 수집이 이어져요.</li>
            <li>
              비밀번호 · 입력 칸(검색창 등)에 쓴 내용, 수집 제외로 정한 사이트는 모으지 않아요. 다만 글 본문 안의 편집
              칸(댓글 편집기 · 노션 문서 등)에 쓴 글은 본문처럼 기록될 수 있어요.
            </li>
            <li>멈추려면 [수집 종료]. 서버로 간 기록은 세션 목록에서 지울 수 있어요.</li>
          </ul>
        </section>
        <Link href="/privacy" target="_blank" rel="noopener" className={styles.link}>
          개인정보처리방침 전체 보기
        </Link>
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            닫기
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={busy} autoFocus>
            {busy ? "시작하는 중…" : "확인하고 시작"}
          </Button>
        </div>
      </div>
    </div>
  );
}
