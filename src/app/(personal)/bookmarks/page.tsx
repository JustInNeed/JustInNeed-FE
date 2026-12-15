"use client";

import { BookmarksView } from "@/features/community/BookmarksView";
import { toSavedBundle, toSavedMindmap } from "@/features/community/toBookmarks";
import { toFeedPost, type FeedPost } from "@/features/community/toCommunityData";
import { resaveBundle, resaveMindmap, useBookmarkTab } from "@/features/community/useBookmarkTab";
import { useSearchTab, type FetchSearchPage } from "@/features/community/useSearchTab";
import { BOOKMARK_PAGE_SIZE, getBookmarkBundles, getBookmarkMindmaps, getLikedMindmaps } from "@/lib/api";
import type { SavedBundle, SavedMindmap } from "@/lib/viewTypes";

// 마인드맵 탭은 카드 · 노드로 저장한 것, 해시태그 탭 아래쪽은 해시태그를 골라 미니 마인드맵으로 저장한 것
const mindmapsBy =
  (target: "HASHTAG" | "NODE"): FetchSearchPage<SavedMindmap> =>
  (_, page) =>
    getBookmarkMindmaps(page, BOOKMARK_PAGE_SIZE, target).then((res) => ({
      items: res.mindmaps.map((item) => toSavedMindmap(item)),
      hasNext: res.hasNext,
    }));
const fetchMindmaps = mindmapsBy("NODE");
const fetchTagMindmaps = mindmapsBy("HASHTAG");

const fetchBundles: FetchSearchPage<SavedBundle> = (_, page) =>
  getBookmarkBundles(page).then((res) => ({ items: res.bundles.map(toSavedBundle), hasNext: res.hasNext }));

const fetchLiked: FetchSearchPage<FeedPost> = (_, page) =>
  getLikedMindmaps(page).then((res) => ({ items: res.mindmaps.map(toFeedPost), hasNext: res.hasNext }));

/** useSearchTab 은 검색어가 있어야 불러온다 — 목록에는 검색어가 없어 고정값을 넘긴다 */
const ALL = "all";
const mindmapIdOf = (post: FeedPost) => post.mindmapId;
const LIKED_OPTIONS = { pageSize: BOOKMARK_PAGE_SIZE, failedMessage: "좋아요 누른 세션을 불러오지 못했어요." };

export default function BookmarksPage() {
  const mindmaps = useBookmarkTab(fetchMindmaps, resaveMindmap);
  const bundles = useBookmarkTab(fetchBundles, resaveBundle);
  const tagMindmaps = useBookmarkTab(fetchTagMindmaps, resaveMindmap);
  const liked = useSearchTab(ALL, ALL, fetchLiked, mindmapIdOf, LIKED_OPTIONS);

  return <BookmarksView mindmaps={mindmaps} bundles={bundles} tagMindmaps={tagMindmaps} liked={liked} />;
}
