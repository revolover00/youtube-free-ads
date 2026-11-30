import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { BadgeCheck, Bell, Loader2, Search, Share2 } from "lucide-react";
import { getChannel, browsePaged } from "../lib/api";
import { fmtViews, videoIdFromUrl } from "../lib/format";
import type { ChannelData, PipedVideo } from "../lib/types";
import { Avatar, ErrorState, SkeletonGrid, VideoCard } from "./Feed";
import { ShortsIcon } from "./icons";
import { useLanguage } from "../lib/i18n";

interface Props {
  channelId: string;
  onOpen: (v: PipedVideo) => void;
  notify: (m: string) => void;
  isSubscribed: boolean;
  onToggleSub: (m: { channelId: string; name: string; avatar?: string }) => void;
  onDismiss: (id: string) => void;
  onOpenShort: (items: PipedVideo[], index: number) => void;
  onAddToPlaylist: (v: PipedVideo) => void;
}

export default function ChannelPage({
  channelId,
  onOpen,
  notify,
  isSubscribed,
  onToggleSub,
  onDismiss,
  onOpenShort,
  onAddToPlaylist,
}: Props) {
  const { t, lang } = useLanguage();
  const TABS = useMemo(
    () => [
      { id: "home", label: t("home") },
      { id: "videos", label: t("videos") },
      { id: "shorts", label: t("shorts") },
      { id: "playlists", label: t("playlists") },
      { id: "about", label: t("about") },
    ],
    [t],
  );
  const [tabId, setTabId] = useState<string>("home");

  useEffect(() => {
    // Keep tab selected when switching language
    const current = TABS.find((t) => t.id === tabId);
    if (!current) setTabId("home");
  }, [TABS, tabId]);

  // Pagination state
  const [allVideos, setAllVideos] = useState<PipedVideo[]>([]);
  const [nextVideos, setNextVideos] = useState<string | null>(null);
  const [allShorts, setAllShorts] = useState<PipedVideo[]>([]);
  const [nextShorts, setNextShorts] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const {
    data,
    isPending: loading,
    isError: error,
    refetch,
  } = useQuery({
    queryKey: ["channel", channelId],
    queryFn: () => getChannel(channelId),
    placeholderData: keepPreviousData,
    enabled: !!channelId,
  });

  useEffect(() => {
    if (data) {
      setAllVideos(data.relatedStreams || []);
      setNextVideos(data.nextVideos || null);
      setAllShorts(data.shorts || []);
      setNextShorts(data.nextShorts || null);
    } else {
      setAllVideos([]);
      setNextVideos(null);
      setAllShorts([]);
      setNextShorts(null);
    }
  }, [data]);

  const loadMore = useCallback(async () => {
    const token = tabId === "shorts" ? nextShorts : nextVideos;
    if (loadingMore || !token) return;

    setLoadingMore(true);
    try {
      const r = await browsePaged(token);
      if (tabId === "shorts") {
        setAllShorts((prev) => {
          const have = new Set(prev.map((v) => v.url));
          return [...prev, ...r.items.filter((v) => !have.has(v.url))];
        });
        setNextShorts(r.next as string | null);
      } else {
        setAllVideos((prev) => {
          const have = new Set(prev.map((v) => v.url));
          return [...prev, ...r.items.filter((v) => !have.has(v.url))];
        });
        setNextVideos(r.next as string | null);
      }
    } catch (e) {
      console.error("Failed to load more channel content", e);
    } finally {
      setLoadingMore(false);
    }
  }, [tabId, nextVideos, nextShorts, loadingMore]);

  useEffect(() => {
    const el = loadMoreRef.current;
    const hasMore = tabId === "shorts" ? !!nextShorts : !!nextVideos;
    const isPaginatable = tabId === "videos" || tabId === "shorts" || tabId === "home";

    if (!el || !hasMore || !isPaginatable) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void loadMore();
        }
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [tabId, nextVideos, nextShorts, loadMore]);

  if (error) {
    return <ErrorState onRetry={() => void refetch()} message={t("channelLoadError")} />;
  }
  if (!data)
    return (
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 pt-4">
        <div className="h-40 rounded-xl bg-yt-surface animate-pulse mb-8" />
        <SkeletonGrid count={4} />
      </div>
    );

  const videos = allVideos.filter((v) => v.url?.includes("/watch"));
  const shorts =
    allShorts.length > 0 ? allShorts : videos.filter((v) => v.duration > 0 && v.duration <= 60);

  const featured = videos[0];
  const cardProps = (v: PipedVideo, i: number) => ({
    video: v,
    onOpen,
    index: i,
    notify,
    onDismiss,
    onChannel: () => {},
    onSaveLater: () => notify(t("savedToWatchLaterToast")),
    onAddToPlaylist,
  });

  // Prefer the handle InnerTube reported; fall back to a /@handle style route param.
  const handle = data.handle || (channelId.startsWith("@") ? channelId : "");

  return (
    <div className="max-w-[1280px] mx-auto pb-10">
      <div className="h-24 sm:h-40 lg:h-52 mx-3 sm:mx-6 mt-3 rounded-xl relative overflow-hidden bg-yt-surface">
        {data.bannerUrl ? (
          <img
            src={data.bannerUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 opacity-30 [background:radial-gradient(circle_at_20%_30%,white,transparent_40%),radial-gradient(circle_at_80%_70%,white,transparent_35%)]" />
        )}
      </div>

      {/*
        YouTube's channel header is left-aligned at every breakpoint — it never
        centres on mobile. Name at 36px/700, then a single metadata line
        "@handle · N subscribers · N videos", then a one-line description.
      */}
      <div className="px-4 sm:px-8 mt-4 flex flex-col sm:flex-row items-start sm:items-end gap-4 sm:gap-6">
        <Avatar
          src={data.avatarUrl}
          name={data.name}
          size="w-20 h-20 sm:w-32 sm:h-32 text-4xl sm:text-6xl"
        />
        <div className="flex-1 min-w-0 text-start">
          <h1 className="flex items-center gap-2 text-[24px] leading-[32px] sm:text-[36px] sm:leading-[44px] font-bold text-yt-text">
            {data.name}
            {data.verified && <BadgeCheck className="w-5 h-5 shrink-0 text-yt-sub" />}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm leading-5 text-yt-sub">
            {handle && <span className="font-medium text-yt-text">{handle}</span>}
            {data.subscriberText ? (
              <span>{data.subscriberText}</span>
            ) : data.subscriberCount != null ? (
              <span>
                {fmtViews(data.subscriberCount, lang)} {t("subscribers")}
              </span>
            ) : null}
            <span>·</span>
            {data.videoCountText ? (
              <span>{data.videoCountText}</span>
            ) : data.videoCount != null ? (
              <span>
                {fmtViews(data.videoCount, lang)} {t("videosWord")}
              </span>
            ) : (
              <span>
                {videos.length}+ {t("videosWord")}
              </span>
            )}
          </div>
          <p className="mt-1 max-w-xl line-clamp-1 text-sm leading-5 text-yt-sub">
            {data.description}
          </p>
          <div className="flex items-center gap-2 mt-4">
            <button
              onClick={() => onToggleSub({ channelId, name: data.name, avatar: data.avatarUrl })}
              className={`yt-pill cursor-pointer ${
                isSubscribed
                  ? ""
                  : "!bg-yt-text !text-yt-bg hover:!bg-[var(--color-yt-chip-active-hover)]"
              }`}
            >
              {isSubscribed && <Bell className="w-4 h-4" />}
              {isSubscribed ? t("subscribed") : t("subscribe")}
            </button>
            <button
              onClick={() => notify(t("channelLinkCopied"))}
              className="yt-pill cursor-pointer"
            >
              <Share2 className="w-4 h-4" /> {t("share")}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 border-b border-yt-border px-2 sm:px-6 sticky top-14 bg-yt-bg z-30">
        <div className="flex gap-1 overflow-x-auto no-scrollbar">
          {TABS.map((tItem) => (
            <button
              key={tItem.id}
              onClick={() => setTabId(tItem.id)}
              className={`shrink-0 h-12 px-4 text-sm font-medium border-b-2 -mb-px cursor-pointer ${
                tabId === tItem.id
                  ? "border-yt-text text-yt-text"
                  : "border-transparent text-yt-sub hover:text-yt-text"
              }`}
            >
              {tItem.label}
            </button>
          ))}
          <button className="shrink-0 px-3 py-3 text-yt-sub" aria-label={t("searchInChannel")}>
            <Search className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="px-3 sm:px-6 mt-6">
        {tabId === "home" && (
          <div className="space-y-8">
            {featured && (
              <div className="rise flex flex-col md:flex-row gap-4 md:gap-6 pb-6 border-b border-yt-border">
                <button
                  onClick={() => onOpen(featured)}
                  className="md:w-[45%] shrink-0 group text-start"
                >
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-yt-raised">
                    <img
                      src={featured.thumbnail}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                </button>
                <div className="md:pt-2">
                  <span className="text-xs text-yt-sub">{t("featuredVideo")}</span>
                  <h2 className="font-bold text-lg sm:text-xl mt-1 leading-snug">
                    {featured.title}
                  </h2>
                  <p className="text-sm text-yt-sub mt-2">
                    {fmtViews(featured.views, lang) &&
                      `${fmtViews(featured.views, lang)} ${t("views")}`}
                  </p>
                  <p className="text-sm text-yt-text/80 mt-3 leading-relaxed line-clamp-3">
                    {data.description}
                  </p>
                </div>
              </div>
            )}
            {shorts.length > 0 && (
              <div className="pt-4 border-t border-yt-border">
                <div className="flex items-center gap-2 mb-4">
                  <ShortsIcon className="w-5 h-5 text-yt-red" />
                  <h3 className="font-bold text-lg">{t("shorts")}</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {shorts.slice(0, 6).map((s, i) => (
                    <button
                      key={s.url}
                      onClick={() => onOpenShort(shorts, i)}
                      className="group text-start rise"
                    >
                      <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-yt-raised">
                        <img
                          src={s.thumbnail}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <span className="absolute top-2 end-2 flex items-center gap-1 text-[11px] font-bold bg-black/60 rounded px-1.5 py-0.5">
                          <ShortsIcon className="w-3 h-3" /> {fmtViews(s.views, lang)}
                        </span>
                      </div>
                      <p className="text-[13px] mt-2 line-clamp-2 leading-snug">{s.title}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="yt-grid">
              {videos.map((v, i) => (
                <VideoCard key={videoIdFromUrl(v.url)} {...cardProps(v, i)} />
              ))}
            </div>
          </div>
        )}

        {tabId === "videos" && (
          <div className="yt-grid">
            {videos.map((v, i) => (
              <VideoCard key={videoIdFromUrl(v.url)} {...cardProps(v, i)} />
            ))}
          </div>
        )}

        {tabId === "shorts" &&
          (shorts.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {shorts.map((s, i) => (
                <button
                  key={s.url}
                  onClick={() => onOpenShort(shorts, i)}
                  className="group text-start rise"
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-yt-raised">
                    <img
                      src={s.thumbnail}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute top-2 end-2 flex items-center gap-1 text-[11px] font-bold bg-black/50 rounded px-1.5 py-0.5">
                      <ShortsIcon className="w-3 h-3" /> {fmtViews(s.views, lang)}
                    </span>
                  </div>
                  <p className="text-[13px] mt-2 line-clamp-2 leading-snug">{s.title}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-20 text-center text-yt-sub text-sm">{t("noShortsInChannel")}</div>
          ))}

        {tabId === "playlists" && (
          <div className="py-20 text-center text-yt-sub text-sm">{t("playlistsNotAvailable")}</div>
        )}

        {tabId === "about" && (
          <div className="max-w-2xl rise">
            <h3 className="font-bold text-lg mb-3">{t("description")}</h3>
            <p className="text-sm leading-relaxed text-yt-text/90 whitespace-pre-line">
              {data.description || t("noDescription")}
            </p>
            <hr className="border-yt-border my-6" />
            <h3 className="font-bold text-lg mb-3">{t("details")}</h3>
            <ul className="space-y-2.5 text-sm text-yt-sub">
              {data.subscriberText ? (
                <li>👥 {data.subscriberText}</li>
              ) : data.subscriberCount != null ? (
                <li>
                  👥 {fmtViews(data.subscriberCount, lang)} {t("subscribers")}
                </li>
              ) : null}
              {data.videoCountText ? (
                <li>🎬 {data.videoCountText}</li>
              ) : data.videoCount != null ? (
                <li>
                  🎬 {fmtViews(data.videoCount, lang)} {t("videosWord")}
                </li>
              ) : (
                <li>
                  🎬 {videos.length}+ {t("videosPublished")}
                </li>
              )}
              {shorts.length > 0 && (
                <li>
                  ⚡ {shorts.length} {t("shorts")}
                </li>
              )}
              <li>🆔 {channelId}</li>
            </ul>
          </div>
        )}

        {/* infinite-scroll sentinel */}
        <div ref={loadMoreRef} className="h-24 flex items-center justify-center text-yt-sub">
          {loadingMore ? (
            <Loader2 className="w-7 h-7 animate-spin" />
          ) : (tabId === "shorts" ? !!nextShorts : !!nextVideos) ? (
            <button
              onClick={() => void loadMore()}
              className="h-9 px-5 rounded-full bg-yt-surface hover:bg-yt-hover text-sm font-medium transition-colors"
            >
              {t("loadMore")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
