"use client";

import { Icon } from "@/components/ui";
import styles from "./Community.module.css";

export interface HashtagSearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  /** 검색어 지우기(×). 값이 있을 때만 보인다 */
  onClear: () => void;
  onFocus?: () => void;
  /** 아래로 결과 목록이 열려 있을 때 — 포커스가 목록으로 가도 초록 테두리를 유지한다 */
  active?: boolean;
}

/**
 * 커뮤니티 · 검색 페이지가 같이 쓰는 해시태그 검색바 (디자인 시안 page-community.jsx 기준). 두 페이지의 높이 · 테두리 · 글자 · 위치가 어긋나지 않게
 * 모양은 여기 한 곳에서만 정한다. 포커스하면 초록 테두리.
 */
export function HashtagSearchBox({ value, onChange, onClear, onFocus, active = false }: HashtagSearchBoxProps) {
  return (
    <div className={`${styles.searchBox} ${active ? styles.searchBoxOn : ""}`}>
      <span className={styles.searchIcon}>
        <Icon name="search" size={16} />
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        placeholder="해시태그로 프로필·마인드맵 찾기 (예: # 파리)"
        aria-label="해시태그 검색"
        className={styles.searchInput}
      />
      {value && (
        <button type="button" onClick={onClear} className={styles.searchClear} aria-label="검색어 지우기">
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  );
}
