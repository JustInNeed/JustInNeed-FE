"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PageHeader, Button, HashChip, Icon, InlineState } from "@/components/ui";
import { usePersonal } from "@/lib/app/PersonalContext";
import { MindmapCard } from "@/components/mindmap/MindmapCard";
import { MindmapDetailModal } from "@/components/mindmap/MindmapDetailModal";
import { MindmapFullView } from "@/components/mindmap/MindmapFullView";
import { getBookmarkOriginal, getCardSessions } from "@/lib/api";
import { useApi } from "@/lib/hooks/useApi";
import type { SavedBundle, SavedMindmap } from "@/lib/viewTypes";
import { toFullMindmap } from "@/features/profile/toProfilePage";
import { withHash } from "@/lib/format";
import { CardDetail, profilePath } from "./CommunityView";
import { FeedCard } from "./FeedCard";
import { MoreResults, tabLabel } from "./SearchView";
import { toOriginalView } from "./toBookmarks";
import { toDetailSession, type FeedPost } from "./toCommunityData";
import { useCardReactions } from "./useCardReactions";
import type { BookmarkTab } from "./useBookmarkTab";
import type { SearchTab } from "./useSearchTab";
import styles from "./Community.module.css";

/** 카드 위 북마크 해제 버튼 — 카드 클릭(팝업)으로 번지지 않는다 */
function UnbookmarkButton({ onClick, dark = false }: { onClick: () => void; dark?: boolean }) {
  return (
    <button
      className={`${styles.unbookmark} ${dark ? styles.unbookmarkDark : ""}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label="북마크 해제"
      title="북마크 해제"
    >
      <Icon name="bookmark" size={dark ? 12 : 14} stroke={0} fill="currentColor" />
    </button>
  );
}

/** 해시태그 탭의 미니 마인드맵 카드 위 저장 해제(휴지통) 버튼 */
function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      className={`${styles.unbookmark} ${styles.unbookmarkDark}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label="저장 해제"
      title="저장 해제"
    >
      <Icon name="trash" size={12} />
    </button>
  );
}

/** 두 목록을 한 탭 이름의 수로 — 둘 다 받은 뒤에만 수를 쓴다 */
function combinedTab(a: SearchTab<unknown>, b: SearchTab<unknown>): SearchTab<unknown> {
  const ready = a.status === "ready" && b.status === "ready";
  return { ...a, status: ready ? "ready" : a.status === "ready" ? b.status : a.status, items: [...a.items, ...b.items], hasNext: a.hasNext || b.hasNext };
}

export interface BookmarksViewProps {
  mindmaps: BookmarkTab<SavedMindmap>;
  bundles: BookmarkTab<SavedBundle>;
  /** 해시태그를 골라 미니 마인드맵으로 저장한 것 — 해시태그 탭 아래쪽 */
  tagMindmaps: BookmarkTab<SavedMindmap>;
  /** 내가 좋아요 누른 세션 카드 */
  liked: SearchTab<FeedPost>;
}

type Filter = "mindmap" | "tags" | "liked";

export function BookmarksView({ mindmaps, bundles, tagMindmaps, liked }: BookmarksViewProps) {
  const [filter, setFilter] = useState<Filter>("mindmap");
  const [detail, setDetail] = useState<SavedMindmap | null>(null);
  const closeDetail = useCallback(() => setDetail(null), []);

  const tabButton = (key: Filter, label: string, tab: SearchTab<unknown>) => (
    <button
      type="button"
      aria-pressed={filter === key}
      className={`${styles.bmTab} ${filter === key ? styles.bmTabOn : ""}`}
      onClick={() => setFilter(key)}
    >
      {tabLabel(label, tab)}
    </button>
  );

  return (
    <div className={styles.page}>
      <PageHeader title="북마크" />
      <div className={styles.bmTabs}>
        {tabButton("mindmap", "마인드맵", mindmaps)}
        {tabButton("tags", "해시태그 묶음", combinedTab(bundles, tagMindmaps))}
        {tabButton("liked", "좋아요 누른 세션", liked)}
      </div>
      <div className={styles.searchBody}>
        {filter === "liked" ? (
          <LikedTab tab={liked} />
        ) : filter === "mindmap" ? (
          <TabBody tab={mindmaps}>
            <div className={styles.bmGrid}>
              {mindmaps.items.map((m) => (
                <MindmapCard
                  key={m.bookmarkId}
                  seed={m.post.id}
                  nodes={m.post.nodes}
                  height={210}
                  title={m.post.title}
                  meta={`by ${m.post.user.name} · 저장 ${m.savedAgo}`}
                  tags={m.post.hashtags.slice(0, 2)}
                  topLeft={<UnbookmarkButton dark onClick={() => mindmaps.remove(m)} />}
                  topRight={`노드 ${m.post.nodes}`}
                  onClick={() => setDetail(m)}
                />
              ))}
            </div>
          </TabBody>
        ) : (
          <TagsTab bundles={bundles} tagMindmaps={tagMindmaps} />
        )}
      </div>

      {detail && <SavedMindmapDetail saved={detail} onClose={closeDetail} />}
    </div>
  );
}

const BOOKMARK_EMPTY = {
  title: "아직 북마크한 항목이 없어요",
  description: "커뮤니티에서 마음에 드는 마인드맵이나 해시태그를 북마크해 보세요.",
};
const LIKED_EMPTY = { title: "아직 좋아요 누른 세션이 없어요", description: "커뮤니티에서 마음에 드는 세션에 좋아요를 눌러 보세요." };

/**
 * 해시태그 탭 — 위에는 해시태그만 저장한 묶음을 줄로 나열하고, 아래에는 해시태그를 골라 미니 마인드맵으로 저장한 카드를 놓는다.
 * 카드를 누르면 고른 해시태그와 거기 이어진 노드만으로 만든 마인드맵을 바로 띄운다 (원래 마인드맵 전체가 아니다)
 */
/** 해시태그로 고른 미니 마인드맵의 제목 — 고른 태그 (graph.hashtags 가 고른 태그만 담는다) */
const pickedTitle = (m: SavedMindmap) => m.graph.hashtags.map((t) => withHash(t.name)).join(" ") || m.post.title;

function TagsTab({ bundles, tagMindmaps }: { bundles: BookmarkTab<SavedBundle>; tagMindmaps: BookmarkTab<SavedMindmap> }) {
  const [open, setOpen] = useState<SavedMindmap | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const view = useMemo(() => (open ? toFullMindmap(open.graph) : null), [open]);
  const both = combinedTab(bundles, tagMindmaps);
  const empty = both.status === "ready" && both.items.length === 0 && !both.hasNext;

  if (empty) return <InlineState kind="empty" title={BOOKMARK_EMPTY.title} description={BOOKMARK_EMPTY.description} />;
  return (
    <>
      <SectionBody tab={bundles}>
        <div className={styles.bundleRows}>
          {bundles.items.map((g) => (
            <div key={g.bookmarkId} className={styles.bundleRow}>
              <div className={styles.bundleRowTags}>
                {g.name !== null && <span className={styles.bundleRowName}>{g.name}</span>}
                {g.tags.map((t) => (
                  <HashChip key={t} label={t} size="lg" />
                ))}
              </div>
              <Button variant="iconSm" onClick={() => bundles.remove(g)} aria-label="저장 해제" title="저장 해제">
                <Icon name="trash" size={12} />
              </Button>
            </div>
          ))}
        </div>
      </SectionBody>
      <SectionBody tab={tagMindmaps} heading="미니 마인드맵">
        <div className={styles.bmGrid}>
          {tagMindmaps.items.map((m) => (
            <MindmapCard
              key={m.bookmarkId}
              seed={m.post.id}
              nodes={m.post.nodes}
              height={210}
              title={pickedTitle(m)}
              meta={`by ${m.post.user.name} · 저장 ${m.savedAgo}`}
              topLeft={<RemoveButton onClick={() => tagMindmaps.remove(m)} />}
              topRight={`노드 ${m.post.nodes}`}
              onClick={() => setOpen(m)}
            />
          ))}
        </div>
      </SectionBody>
      {open && view && <MindmapFullView title={`${open.post.user.name}님 마인드맵에서 고른 ${pickedTitle(open)}`} mindmap={view} onClose={close} />}
    </>
  );
}

/** 해시태그 탭 안 한 구역의 로딩 · 실패 · 더 보기. 비면 아무것도 그리지 않는다 (두 구역이 다 비면 탭이 빈 안내를 띄운다) */
function SectionBody({ tab, heading, children }: { tab: SearchTab<unknown>; heading?: string; children: ReactNode }) {
  if (tab.status === "error") return <InlineState kind="error" title={tab.error ?? "북마크를 불러오지 못했어요."} onRetry={tab.retry} />;
  if (tab.status !== "ready") return <div className={styles.state}>불러오는 중…</div>;
  if (tab.items.length === 0 && !tab.hasNext) return null;
  return (
    <section className={styles.bmSection}>
      {heading && <h3 className={styles.bmSectionTitle}>{heading}</h3>}
      {tab.items.length > 0 && children}
      <MoreResults tab={tab} />
    </section>
  );
}

/**
 * 좋아요 누른 세션 — 커뮤니티 피드와 같은 카드. 여기서 좋아요를 풀어도 카드는 남아 다시 누를 수 있고,
 * 다음에 화면을 열면 빠진다. 공개에서 빠지거나 작성자가 탈퇴한 세션은 BE 가 빼고 준다
 */
function LikedTab({ tab }: { tab: SearchTab<FeedPost> }) {
  const router = useRouter();
  const { member } = usePersonal();
  const { withReaction, toggleLike, toggleBookmark } = useCardReactions();
  const [detail, setDetail] = useState<FeedPost | null>(null);
  const closeDetail = useCallback(() => setDetail(null), []);

  return (
    <TabBody tab={tab} emptyText={LIKED_EMPTY} failed="좋아요 누른 세션을 불러오지 못했어요.">
      <div className={styles.feedList}>
        {tab.items.map((base) => {
          const post = withReaction(base);
          return (
            <FeedCard
              key={post.id}
              post={post}
              canLike={post.ownerId !== member.id}
              onToggleLike={() => toggleLike(post)}
              onToggleBookmark={() => toggleBookmark(post)}
              onOpen={() => setDetail(base)}
            />
          );
        })}
      </div>
      {detail && <CardDetail post={withReaction(detail)} onClose={closeDetail} onOpenProfile={(id) => router.push(profilePath(id))} />}
    </TabBody>
  );
}

/** 탭 하나의 로딩 · 실패 · 빈 상태 · 더 보기. 앞에서 다 해제했어도 더 있으면 빈 안내 대신 더 보기가 남는다 */
function TabBody({
  tab,
  children,
  emptyText = BOOKMARK_EMPTY,
  failed = "북마크를 불러오지 못했어요.",
}: {
  tab: SearchTab<unknown>;
  children: ReactNode;
  emptyText?: { title: string; description: string };
  failed?: string;
}) {
  if (tab.status === "error") return <InlineState kind="error" title={tab.error ?? failed} onRetry={tab.retry} />;
  if (tab.status !== "ready") return <div className={styles.state}>불러오는 중…</div>;
  const empty = tab.items.length === 0;
  return (
    <>
      {empty && !tab.hasNext ? (
        <InlineState kind="empty" title={emptyText.title} description={emptyText.description} />
      ) : (
        !empty && children
      )}
      <MoreResults tab={tab} />
    </>
  );
}

/** 카드 상세 팝업 — 열 때 관련 세션을 불러온다. 여러 세션에서 고른 저장은 세션 목록이 없다 */
function SavedMindmapDetail({ saved, onClose }: { saved: SavedMindmap; onClose: () => void }) {
  const router = useRouter();
  const { bookmarkId, sessionId, ownerId, post } = saved;
  const sessions = useApi(
    () => getCardSessions(sessionId as number).then((r) => r.sessions.map(toDetailSession)),
    [sessionId],
    { enabled: sessionId !== null },
  );

  // 원래 마인드맵은 누를 때 불러온다. 전체 보기를 닫았다 다시 열면 받은 값을 그대로 쓴다
  const [originalRequested, setOriginalRequested] = useState(false);
  const [originalOpen, setOriginalOpen] = useState(false);
  const closeOriginal = useCallback(() => setOriginalOpen(false), []);
  const original = useApi(() => getBookmarkOriginal(bookmarkId), [bookmarkId], { enabled: originalRequested });
  const view = useMemo(() => (original.data ? toOriginalView(original.data) : null), [original.data]);

  if (originalOpen && view) {
    return (
      <MindmapFullView
        title={`${post.user.name}님의 전체 마인드맵`}
        mindmap={view.mindmap}
        highlightIds={view.highlightIds}
        onClose={closeOriginal}
      />
    );
  }

  return (
    <MindmapDetailModal
      post={post}
      sessions={sessionId === null ? null : (sessions.data ?? [])}
      sessionsStatus={
        sessions.error ? (
          <InlineState kind="error" title={sessions.error} onRetry={sessions.refetch} />
        ) : sessions.loading ? (
          <div className={styles.sectionState}>불러오는 중…</div>
        ) : undefined
      }
      onClose={onClose}
      onOpenProfile={() => router.push(profilePath(ownerId))}
      onSessionClick={(id) => router.push(`/sessions/${id}`)}
      actions={
        original.error ? (
          <InlineState kind="error" title="원래 마인드맵을 불러오지 못했어요." description={original.error} onRetry={original.refetch} />
        ) : original.data && !view ? (
          <InlineState kind="empty" title="원래 마인드맵을 볼 수 없어요" description="작성자가 공개 범위를 바꿨거나 삭제했을 수 있어요." />
        ) : (
          <Button
            variant="primary"
            disabled={originalRequested && !original.data}
            onClick={() => {
              setOriginalRequested(true);
              setOriginalOpen(true);
            }}
          >
            <Icon name="network" size={13} />
            {originalRequested && !original.data ? "불러오는 중…" : "원래 마인드맵에서 보기"}
          </Button>
        )
      }
    />
  );
}
