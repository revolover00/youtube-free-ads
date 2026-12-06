import { useEffect, useState } from "react";
import {
  ClockIcon,
  GamingIcon,
  HistoryIcon,
  MusicIcon,
  NewsIcon,
  PlayCircleIcon,
  PlusIcon,
  SaveIcon,
  ShuffleIcon,
  SpinnerIcon,
  SportsIcon,
  ThumbUpIcon,
  TrashIcon,
  TrendingIcon,
} from "./yt-icons";
import { getTrending, searchVideos } from "../lib/api";
import { TOPIC_QUERY } from "../lib/config";
import { getMeta, getCustomPlaylists, createCustomPlaylist } from "../lib/store";
import type { PipedVideo, UserPlaylist } from "../lib/types";
import { EmptyState, ErrorState, SkeletonGrid, VideoCard } from "./Feed";
import { useLanguage } from "../lib/i18n";

export type LibraryKey =
  | "السجل"
  | "History"
  | "المشاهدة لاحقاً"
  | "Watch Later"
  | "مقاطع أعجبتني"
  | "Liked Videos"
  | "قوائم التشغيل"
  | "Playlists"
  | "مقاطع الفيديو"
  | "Your Videos"
  | "الرائج"
  | "Trending"
  | "الموسيقى"
  | "Music"
  | "الألعاب"
  | "Gaming"
  | "الأخبار"
  | "News"
  | "الرياضة"
  | "Sports";

interface Props {
  page: LibraryKey | string;
  watchLater: string[];
  liked: string[];
  history: string[];
  onOpen: (v: PipedVideo) => void;
  onChannel: (id: string, name: string) => void;
  notify: (m: string) => void;
  onDismiss: (id: string) => void;
  onRemoveLater: (id: string) => void;
  onClearHistory: () => void;
  isSaved: (id: string) => boolean;
  onSaveLater: (id: string, video?: PipedVideo) => void;
  /** Open the "add to playlist" dialog for a video. */
  onAddToPlaylist?: (v: PipedVideo) => void;
}

function normalizeKey(page: string): string {
  // Case-insensitive on purpose. This maps a user-facing label onto an
  // internal key, and a label is prose: "Liked videos" and "Liked Videos"
  // are the same page to everyone except a switch statement. Matching
  // exactly meant a one-letter drift in i18n silently blanked a page.
  switch (page.trim().toLowerCase()) {
    case "history":
    case "السجل":
      return "history";
    case "watch later":
    case "المشاهدة لاحقاً":
      return "watchLater";
    case "liked videos":
    case "مقاطع أعجبتني":
      return "liked";
    case "playlists":
    case "قوائم التشغيل":
      return "playlists";
    case "your videos":
    case "مقاطع الفيديو":
      return "videos";
    case "trending":
    case "الرائج":
      return "trending";
    case "music":
    case "الموسيقى":
      return "music";
    case "gaming":
    case "الألعاب":
      return "gaming";
    case "news":
    case "الأخبار":
      return "news";
    case "sports":
    case "الرياضة":
      return "sports";
    default:
      return page;
  }
}

function idsToVideos(ids: string[]): PipedVideo[] {
  return ids
    .map((id) => {
      const m = getMeta(id);
      if (!m) return null;
      return {
        url: `/watch?v=${id}`,
        title: m.title,
        thumbnail: m.thumbnail,
        uploaderName: m.uploaderName,
        uploaderAvatar: m.uploaderAvatar,
        duration: m.duration ?? 0,
      } as PipedVideo;
    })
    .filter(Boolean) as PipedVideo[];
}

export default function LibraryPage(props: Props) {
  const { page } = props;
  const { t } = useLanguage();
  const normalized = normalizeKey(page);

  const [customPlaylists, setCustomPlaylists] = useState<UserPlaylist[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  useEffect(() => {
    if (normalized === "playlists") {
      getCustomPlaylists().then(setCustomPlaylists);
    }
  }, [normalized]);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    const pl = await createCustomPlaylist(newTitle.trim());
    setCustomPlaylists((prev) => [pl, ...prev]);
    setNewTitle("");
    setShowCreate(false);
    props.notify(t("playlistCreatedToast"));
  };

  const metaMap: Record<
    string,
    {
      icon: React.ComponentType<{ className?: string }>;
      title: string;
      empty: string;
      playlist?: boolean;
    }
  > = {
    history: {
      icon: HistoryIcon,
      title: t("history"),
      empty: t("historyEmptyMessage"),
    },
    watchLater: {
      icon: ClockIcon,
      title: t("watchLater"),
      empty: t("watchLaterEmptyMessage"),
      playlist: true,
    },
    liked: {
      icon: ThumbUpIcon,
      title: t("likedVideos"),
      empty: t("likedVideosEmptyMessage"),
      playlist: true,
    },
    playlists: {
      icon: SaveIcon,
      title: t("playlists"),
      empty: "",
    },
    videos: {
      icon: PlayCircleIcon,
      title: t("yourVideos"),
      empty: t("yourVideosEmptyMessage"),
    },
    trending: {
      icon: TrendingIcon,
      title: t("trending"),
      empty: t("trendingEmptyMessage"),
    },
    music: {
      icon: MusicIcon,
      title: t("music"),
      empty: t("noResultsGeneric"),
    },
    gaming: {
      icon: GamingIcon,
      title: t("gaming"),
      empty: t("noResultsGeneric"),
    },
    news: {
      icon: NewsIcon,
      title: t("news"),
      empty: t("noResultsGeneric"),
    },
    sports: {
      icon: SportsIcon,
      title: t("sports"),
      empty: t("noResultsGeneric"),
    },
  };

  const meta = metaMap[normalized] || {
    icon: SaveIcon,
    title: page,
    empty: t("noContent"),
  };

  // remote query key
  let remoteKey: string | null = null;
  if (normalized === "trending") remoteKey = "__trending";
  else if (normalized === "music") remoteKey = TOPIC_QUERY["موسيقى"] || "music songs";
  else if (normalized === "gaming") remoteKey = TOPIC_QUERY["ألعاب"] || "gaming";
  else if (normalized === "news") remoteKey = "news today";
  else if (normalized === "sports") remoteKey = "sports highlights";

  const [remote, setRemote] = useState<PipedVideo[] | null>(null);
  const [remoteErr, setRemoteErr] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!remoteKey) return;
    let alive = true;
    setRemote(null);
    setRemoteErr(false);
    const load = remoteKey === "__trending" ? getTrending() : searchVideos(remoteKey);
    load.then((r) => alive && setRemote(r)).catch(() => alive && setRemoteErr(true));
    return () => {
      alive = false;
    };
  }, [remoteKey, attempt]);

  const cardProps = (v: PipedVideo, i: number) => ({
    video: v,
    onOpen: props.onOpen,
    index: i,
    notify: props.notify,
    onDismiss: props.onDismiss,
    onChannel: props.onChannel,
    // Every row of Watch Later is, by definition, saved. Badging them all
    // tells the reader nothing and just covers part of each thumbnail.
    saved: normalized === "watchLater" ? false : props.isSaved(v.url.split("v=")[1]),
    onSaveLater: () => props.onSaveLater(v.url.split("v=")[1], v),
    onAddToPlaylist: props.onAddToPlaylist,
  });

  // ---- Playlists overview ----
  if (normalized === "playlists") {
    const systemLists = [
      {
        key: "watchLater",
        name: t("watchLater"),
        count: props.watchLater.length,
        thumb: idsToVideos(props.watchLater)[0]?.thumbnail,
        type: "system",
      },
      {
        key: "liked",
        name: t("likedVideos"),
        count: props.liked.length,
        thumb: idsToVideos(props.liked)[0]?.thumbnail,
        type: "system",
      },
    ];

    const allLists = [
      ...systemLists,
      ...customPlaylists.map((p) => ({
        key: p.id,
        name: p.title,
        count: p.videoIds.length,
        thumb: p.thumbnail,
        type: "custom",
      })),
    ];

    return (
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 pt-4 lg:pt-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-bold text-2xl flex items-center gap-3">
            <SaveIcon className="w-7 h-7" /> {t("playlists")}
          </h1>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 h-9 px-4 rounded-full bg-yt-blue text-black font-bold text-sm"
          >
            <PlusIcon className="w-4 h-4" />
            {t("newPlaylist")}
          </button>
        </div>

        {showCreate && (
          <div className="mb-8 p-4 rounded-xl bg-yt-surface border border-yt-border animate-in slide-in-from-top-4">
            <h3 className="font-bold mb-3">{t("createNewPlaylist")}</h3>
            <div className="flex gap-2">
              <input
                autoFocus
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t("playlistTitlePlaceholder")}
                className="flex-1 bg-yt-bg border border-yt-border rounded-lg px-3 py-2 outline-none focus:border-yt-blue transition-colors"
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              />
              <button
                onClick={handleCreate}
                disabled={!newTitle.trim()}
                className="rounded-lg bg-yt-text px-4 py-2 font-medium text-yt-bg disabled:opacity-50"
              >
                {t("create")}
              </button>
              <button
                onClick={() => setShowCreate(false)}
                className="bg-yt-raised px-4 py-2 rounded-lg font-bold"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        )}

        <div className="yt-grid">
          {allLists.map((pl, i) => (
            <button
              key={pl.key}
              className="group text-start rise"
              style={{ animationDelay: `${i * 60}ms` }}
              onClick={() => {
                if (pl.type === "system") {
                  window.dispatchEvent(new CustomEvent("yt:nav", { detail: pl.name }));
                } else {
                  window.dispatchEvent(new CustomEvent("yt:nav", { detail: `playlist:${pl.key}` }));
                }
              }}
            >
              <div className="relative aspect-video rounded-xl overflow-hidden bg-yt-raised shadow-lg group-hover:shadow-yt-blue/10 transition-shadow">
                {pl.thumb ? (
                  <img
                    src={pl.thumb}
                    alt={pl.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-yt-surface flex items-center justify-center">
                    <SaveIcon className="w-10 h-10 text-yt-sub opacity-20" />
                  </div>
                )}
                <div className="absolute inset-y-0 end-0 w-2/5 bg-black/70 flex flex-col items-center justify-center text-white border-s border-white/10">
                  <SaveIcon className="w-5 h-5 mb-1" />
                  <span className="font-bold">{pl.count}</span>
                </div>
              </div>
              <h3 className="font-bold text-[15px] mt-3 group-hover:text-yt-blue transition-colors line-clamp-1">
                {pl.name}
              </h3>
              <p className="text-[13px] text-yt-sub mt-0.5">
                {pl.type === "system" ? t("systemPlaylist") : t("customPlaylist")}
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ---- empty/informational pages ----
  if (normalized === "videos") {
    return (
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 pt-6">
        <h1 className="font-bold text-2xl mb-6 flex items-center gap-3">
          <meta.icon className="w-7 h-7" /> {meta.title}
        </h1>
        <EmptyState message={meta.empty} />
      </div>
    );
  }

  // ---- remote pages ----
  if (remoteKey) {
    return (
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 pt-4 lg:pt-6">
        <h1 className="font-bold text-2xl mb-6 flex items-center gap-3">
          <meta.icon className="w-7 h-7" /> {meta.title}
        </h1>
        {remoteErr ? (
          <ErrorState onRetry={() => setAttempt((a) => a + 1)} />
        ) : remote === null ? (
          <SkeletonGrid />
        ) : remote.length === 0 ? (
          <EmptyState message={meta.empty} />
        ) : (
          <div className="yt-grid">
            {remote.map((v, i) => (
              <VideoCard key={v.url} {...cardProps(v, i)} />
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---- local list pages ----
  const ids =
    normalized === "history"
      ? props.history
      : normalized === "watchLater"
        ? props.watchLater
        : props.liked;
  const list = idsToVideos(ids);

  if (meta.playlist) {
    return (
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 pt-4 lg:pt-6 flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-80 shrink-0">
          <div
            className="rounded-xl p-5 text-white relative overflow-hidden"
            style={{
              background:
                normalized === "liked"
                  ? "linear-gradient(160deg,#3ea6ff,#1e3a8a)"
                  : "linear-gradient(160deg,#ff0000,#7f1d1d)",
            }}
          >
            <div className="absolute inset-0 opacity-20 [background:radial-gradient(circle_at_top,white,transparent_60%)]" />
            <meta.icon className="w-9 h-9 mb-4" />
            <h1 className="font-bold text-2xl leading-tight">{meta.title}</h1>
            <p className="text-sm text-white/80 mt-2">
              {list.length} {t("videosSavedOnDevice")}
            </p>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => list[0] && props.onOpen(list[0])}
                disabled={!list.length}
                className="flex h-9 flex-1 items-center justify-center gap-2 rounded-full bg-yt-text text-sm font-medium text-yt-bg disabled:opacity-50"
              >
                <PlayCircleIcon className="w-4 h-4" /> {t("playAll")}
              </button>
              <button
                onClick={() =>
                  list.length && props.onOpen(list[Math.floor(Math.random() * list.length)])
                }
                disabled={!list.length}
                className="w-9 h-9 rounded-full bg-white/20 grid place-items-center disabled:opacity-50"
                aria-label={t("shuffle")}
              >
                <ShuffleIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
        <div className="flex-1 min-w-0">
          {list.length === 0 ? (
            <EmptyState message={meta.empty} />
          ) : (
            <div className="space-y-3">
              {list.map((v, i) => (
                <div key={v.url} className="flex items-center gap-2 group">
                  <span className="w-6 text-center text-sm text-yt-sub shrink-0 tabular-nums">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <VideoCard {...cardProps(v, i)} layout="compact" />
                  </div>
                  {normalized === "watchLater" && (
                    <button
                      onClick={() => {
                        props.onRemoveLater(v.url.split("v=")[1]);
                        props.notify(t("removeFromWatchLater"));
                      }}
                      className="w-9 h-9 rounded-full hover:bg-yt-surface grid place-items-center shrink-0 text-yt-sub hover:text-red-400"
                      aria-label="Remove"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // history page
  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-6 pt-4 lg:pt-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="font-bold text-2xl flex items-center gap-3">
          <meta.icon className="w-7 h-7" /> {meta.title}
        </h1>
        {list.length > 0 && (
          <button
            onClick={() => {
              props.onClearHistory();
              props.notify(t("historyClearedToast"));
            }}
            className="yt-pill flex items-center gap-2"
          >
            <TrashIcon className="w-4 h-4" /> {t("clearHistory")}
          </button>
        )}
      </div>
      {ids.length === 0 ? (
        <EmptyState message={meta.empty} />
      ) : list.length === 0 ? (
        <div className="flex items-center gap-3 text-yt-sub text-sm py-10">
          <SpinnerIcon className="w-5 h-5 animate-spin" /> {t("loadingHistoryData")}
        </div>
      ) : (
        <div className="max-w-4xl space-y-3">
          {list.map((v, i) => (
            <VideoCard key={v.url} {...cardProps(v, i)} layout="compact" />
          ))}
        </div>
      )}
    </div>
  );
}
