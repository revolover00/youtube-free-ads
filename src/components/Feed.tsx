import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getStreams } from "../lib/api";
import { appStore, useAppStore } from "../lib/appStore";
import {
  AlertIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  ListPlusIcon,
  MoreIcon,
  MoreVerticalIcon,
  RefreshIcon,
  SaveIcon,
  ShareIcon,
  ShortsGlyph,
  SparkleIcon,
  ThumbDownIcon,
  VerifiedIcon,
  WatchLaterIcon,
} from "./yt-icons";
import { ShortsIcon } from "./icons";
import {
  fmtDuration,
  fmtViews,
  isLiveStream,
  isShortsVideo,
  timeAgo,
  videoIdFromUrl,
  channelIdFromUrl,
} from "../lib/format";
import type { PipedVideo, SearchChannel, SearchPlaylist } from "../lib/types";
import { useLanguage } from "../lib/i18n";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

export function Avatar({
  src,
  name,
  size = "w-9 h-9 text-xs",
}: {
  src?: string;
  name: string;
  size?: string;
}) {
  const [err, setErr] = useState(false);
  /*
    `name` is typed as required, but it arrives from localStorage through
    an unchecked cast, so it can be undefined at runtime. Guarding only
    the letter still left the hue to throw on exactly the input the guard
    was written for -- and a throw here takes down the whole page.
  */
  const safeName = typeof name === "string" ? name.trim() : "";
  const letter = safeName.charAt(0) || "؟";
  const hue = [...safeName].reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;

  if (!src || err) {
    return (
      <div
        className={`${size} rounded-full grid place-items-center font-bold text-white shrink-0 shadow-sm`}
        style={{ background: `hsl(${hue} 60% 45%)` }}
      >
        {letter}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={safeName}
      onError={() => setErr(true)}
      className={`${size} rounded-full object-cover shrink-0 bg-yt-surface`}
      loading="lazy"
    />
  );
}

export interface ChipItem {
  id: string;
  label: string;
}

export function ChipsBar({
  active,
  onChange,
  chips,
  onOpenAIAlgorithm,
  isAIActive,
}: {
  active: string;
  onChange: (c: string) => void;
  chips?: (ChipItem | string)[];
  onOpenAIAlgorithm?: () => void;
  isAIActive?: boolean;
}) {
  const { t, isAr } = useLanguage();

  const defaultChips: ChipItem[] = [
    { id: "All", label: t("chipAll") },
    { id: "Trending", label: t("chipTrending") },
    { id: "Gaming", label: t("chipGaming") },
    { id: "Minecraft", label: t("chipMinecraft") },
    { id: "Technology", label: t("chipTechnology") },
    { id: "Cooking", label: t("chipCooking") },
    { id: "Travel", label: t("chipTravel") },
    { id: "Music", label: t("chipMusic") },
    { id: "Cars", label: t("chipCars") },
  ];

  const list: ChipItem[] = chips
    ? chips.map((c) => (typeof c === "string" ? { id: c, label: c } : c))
    : defaultChips;

  /*
    The reference puts a round arrow at whichever end of the chip row is
    still scrollable, over a short fade of the page background. Without
    them an overflowing row looks like a row that simply ends, and on a
    desktop with no touchpad there is no obvious way to reach the chips
    past the edge.
  */
  const [rail, setRail] = useState<HTMLDivElement | null>(null);
  const [overflow, setOverflow] = useState({ start: false, end: false });

  useEffect(() => {
    if (!rail) return;
    const read = () => {
      // `scrollLeft` runs negative in a right-to-left row, so compare on
      // magnitude rather than sign and the same code serves both.
      const pos = Math.abs(rail.scrollLeft);
      const max = rail.scrollWidth - rail.clientWidth;
      setOverflow({ start: pos > 1, end: max - pos > 1 });
    };
    read();
    rail.addEventListener("scroll", read, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(rail);
    return () => {
      rail.removeEventListener("scroll", read);
      ro.disconnect();
    };
  }, [rail, list.length]);

  const nudge = (dir: 1 | -1) =>
    rail?.scrollBy({ left: dir * Math.max(200, rail.clientWidth * 0.8), behavior: "smooth" });

  return (
    <div className="sticky top-14 z-40 bg-yt-bg py-3 relative">
      {overflow.start && (
        <div className="yt-chip-fade yt-chip-fade-start absolute inset-y-0 start-0 z-10 flex items-center pe-6">
          <button
            type="button"
            onClick={() => nudge(isAr ? 1 : -1)}
            className="yt-icon-btn"
            aria-label={isAr ? "السابق" : "Previous"}
          >
            <ChevronLeftIcon className="h-6 w-6 rtl:rotate-180" />
          </button>
        </div>
      )}
      {overflow.end && (
        <div className="yt-chip-fade yt-chip-fade-end absolute inset-y-0 end-0 z-10 flex items-center ps-6">
          <button
            type="button"
            onClick={() => nudge(isAr ? -1 : 1)}
            className="yt-icon-btn"
            aria-label={isAr ? "التالي" : "Next"}
          >
            <ChevronRightIcon className="h-6 w-6 rtl:rotate-180" />
          </button>
        </div>
      )}
      <div ref={setRail} className="flex gap-3 overflow-x-auto no-scrollbar items-center">
        {onOpenAIAlgorithm && (
          <button
            onClick={onOpenAIAlgorithm}
            className="yt-chip flex items-center gap-1.5"
            data-selected={isAIActive ? "true" : "false"}
          >
            <SparkleIcon className="w-4 h-4 shrink-0" />
            <span>{isAr ? "خوارزمية الذكاء" : "AI feed"}</span>
          </button>
        )}

        {list.map((c) => {
          const isSelected = active === c.id || active === c.label;
          return (
            <button
              key={c.id}
              onClick={() => onChange(c.id)}
              className="yt-chip"
              data-selected={isSelected ? "true" : "false"}
            >
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CardMenu({
  video,
  onDismiss,
  onDismissChannel,
  notify,
  onSaveLater,
  onAddToPlaylist,
  saved,
  videoUrl,
}: {
  video?: PipedVideo;
  onDismiss: () => void;
  onDismissChannel?: () => void;
  notify: (m: string) => void;
  onSaveLater: () => void;
  onAddToPlaylist?: () => void;
  saved: boolean;
  videoUrl?: string;
}) {
  const { t, dir, isAr } = useLanguage();
  const [open, setOpen] = useState(false);

  const handleAddToQueue = () => {
    if (video) {
      appStore.addToQueue(video);
      notify(isAr ? "تمت الإضافة إلى قائمة الانتظار" : "Added to queue");
    } else {
      notify(t("addedToQueueToast"));
    }
  };

  const handlePlayNext = () => {
    if (video) {
      appStore.playNext(video);
      notify(isAr ? "سيتم تشغيله بعد المقطع الحالي" : "Set to play next");
    }
  };

  const items = [
    {
      icon: ClockIcon,
      label: saved ? t("removeFromWatchLater") : t("saveToWatchLater"),
      act: onSaveLater,
    },
    {
      icon: ListPlusIcon,
      label: isAr ? "إضافة إلى قائمة تشغيل" : "Add to playlist",
      act: () => onAddToPlaylist?.(),
    },
    {
      icon: SaveIcon,
      label: isAr ? "تشغيل بعد الحالي" : "Play next",
      act: handlePlayNext,
    },
    {
      icon: ListPlusIcon,
      label: t("addToQueue"),
      act: handleAddToQueue,
    },
    {
      icon: ShareIcon,
      label: t("share"),
      act: () => {
        const link = videoUrl
          ? `${window.location.origin}${videoUrl.startsWith("/") ? "" : "/"}${videoUrl}`
          : window.location.href;
        if (typeof navigator !== "undefined" && navigator.clipboard) {
          navigator.clipboard.writeText(link);
        }
        notify(t("linkCopied"));
      },
    },
    {
      icon: ThumbDownIcon,
      label: t("notInterested"),
      act: onDismiss,
      danger: true,
    },
    ...(onDismissChannel
      ? [
          {
            icon: AlertIcon,
            label: isAr ? "عدم اقتراح القناة" : "Don't recommend channel",
            act: onDismissChannel,
            danger: true,
          },
        ]
      : []),
  ];

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <DropdownMenu dir={dir} open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <button
            className={`w-8 h-8 -me-1 rounded-full hover:bg-yt-surface grid place-items-center shrink-0 transition-opacity outline-none ${
              open
                ? "opacity-100 bg-yt-surface text-yt-text"
                : "opacity-0 group-hover:opacity-100 max-md:opacity-100 text-yt-sub hover:text-yt-text"
            }`}
            onClick={(e) => {
              e.stopPropagation();
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
            aria-label="Options"
          >
            <MoreIcon className="w-5 h-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          side="bottom"
          sideOffset={6}
          className="z-[999] w-56 rounded-xl bg-yt-raised border border-yt-border py-1.5 yt-menu-shadow text-yt-text backdrop-blur-none animate-in fade-in duration-100"
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((it) => (
            <DropdownMenuItem
              key={it.label}
              onSelect={() => it.act()}
              onClick={() => it.act()}
              className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-lg cursor-pointer text-sm outline-none transition-colors select-none ${
                it.danger
                  ? "text-red-400 hover:text-red-300 hover:bg-yt-surface focus:bg-yt-surface focus:text-red-300"
                  : "text-yt-text hover:bg-yt-surface hover:text-yt-text focus:bg-yt-surface focus:text-yt-text"
              }`}
            >
              <it.icon className="w-4 h-4 shrink-0" />
              <span>{it.label}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function VideoCard({
  video,
  onOpen,
  index,
  onDismiss,
  onDismissChannel,
  notify,
  onChannel,
  onSaveLater,
  onAddToPlaylist,
  saved,
  layout = "grid",
}: {
  video: PipedVideo;
  onOpen: (v: PipedVideo) => void;
  index: number;
  onDismiss?: (id: string) => void;
  onDismissChannel?: (channelId: string) => void;
  notify: (m: string) => void;
  onChannel?: (channelId: string, name: string) => void;
  onSaveLater?: () => void;
  onAddToPlaylist?: (v: PipedVideo) => void;
  saved?: boolean;
  layout?: "grid" | "list" | "compact";
}) {
  const { lang, t } = useLanguage();
  const id = videoIdFromUrl(video.url);
  const channelId = channelIdFromUrl(video.uploaderUrl || "");

  const { playbackTimes } = useAppStore();
  const watched = (id && playbackTimes[id]) || 0;
  const pct = video.duration > 0 ? Math.min(100, (watched / video.duration) * 100) : 0;
  const isWatched = pct >= 90;
  /*
    Views and upload date are both optional -- a video restored from the
    local metadata cache has neither. Build the line once and let the
    layouts skip the element entirely when it is empty, instead of
    rendering a blank div that still reserves its line box.
  */
  const metaLine = [
    fmtViews(video.views, lang) && `${fmtViews(video.views, lang)} ${t("views")}`,
    timeAgo(video.uploaded, video.uploadedDate, lang),
  ]
    .filter(Boolean)
    .join(" · ");

  const remaining = Math.max(0, video.duration - watched);
  const remainingStr = fmtDuration(remaining);

  const queryClient = useQueryClient();
  const cardRef = useRef<HTMLElement>(null);
  const prefetchedRef = useRef(false);

  const handlePrefetch = useCallback(() => {
    if (!id || prefetchedRef.current) return;
    prefetchedRef.current = true;
    queryClient.prefetchQuery({
      queryKey: ["video", id],
      queryFn: () => getStreams(id),
    });
  }, [id, queryClient]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || !id) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          handlePrefetch();
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [id, handlePrefetch]);

  const menu = (
    <CardMenu
      video={video}
      notify={notify}
      saved={!!saved}
      videoUrl={video.url}
      onSaveLater={() => onSaveLater?.()}
      onAddToPlaylist={() => onAddToPlaylist?.(video)}
      onDismiss={() => {
        onDismiss?.(id);
      }}
      onDismissChannel={
        channelId
          ? () => {
              onDismissChannel?.(channelId);
            }
          : undefined
      }
    />
  );

  const isLive = isLiveStream(video);
  const isShort = isShortsVideo(video);
  const durationStr = fmtDuration(video.duration);

  /*
    Prefer a thumbnail the record already carries. Deriving the URL from the
    id unconditionally threw away any supplied image, which is wrong twice
    over: a caller that went to the trouble of providing one meant it, and
    under the UI fixture the supplied images are self-contained data URIs
    while the derived i.ytimg.com URL is unreachable here. That left broken
    images on every page while the audit still scored them clean.
  */
  const supplied = video.thumbnail && video.thumbnail.length > 0 ? video.thumbnail : null;
  const thumbSrc = supplied ?? (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined);
  const srcSet =
    !supplied && id
      ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg 320w, https://i.ytimg.com/vi/${id}/hqdefault.jpg 480w, https://i.ytimg.com/vi/${id}/maxresdefault.jpg 1280w`
      : undefined;

  const thumb = (
    <div className="yt-thumb aspect-video">
      <img
        src={thumbSrc}
        srcSet={srcSet}
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        /*
          Decorative: the title is rendered as text right below this image, so
          a duplicate alt would be announced twice and a failed load would
          paint the whole title across the thumbnail.
        */
        alt=""
        loading={index < 4 ? "eager" : "lazy"}
        fetchPriority={index < 4 ? "high" : "low"}
        decoding="async"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
        /*
          A thumbnail that fails to load paints the browser's torn-image
          glyph, which reads as a broken app rather than a missing picture.
          The tile already has a surface colour underneath, so hide the
          image and let that show through.
        */
        onError={(e) => {
          e.currentTarget.style.visibility = "hidden";
        }}
        onLoad={(e) => {
          e.currentTarget.style.visibility = "";
        }}
      />
      {isLive ? (
        <span className="yt-badge-time flex items-center gap-1.5 !bg-yt-red">
          <span className="w-2 h-2 rounded-full bg-white live-dot" />
          <span>{lang === "ar" ? "مباشر" : "LIVE"}</span>
        </span>
      ) : isShort ? (
        <span className="yt-badge-time flex items-center gap-1">
          <ShortsGlyph className="w-3.5 h-3.5 text-yt-red" />
          <span>{durationStr || (lang === "ar" ? "شورتس" : "Shorts")}</span>
        </span>
      ) : durationStr ? (
        <span className="yt-badge-time">
          {pct >= 2 && pct < 90 && remainingStr ? (
            <>
              <span className="group-hover:hidden">{durationStr}</span>
              <span className="hidden group-hover:inline">
                {lang === "ar" ? `يتبقى ${remainingStr}` : `${remainingStr} left`}
              </span>
            </>
          ) : (
            <span>{durationStr}</span>
          )}
        </span>
      ) : null}
      {isWatched && (
        <span className="absolute top-2 start-2 z-10 rounded bg-black/60 px-1 py-[3px] text-[12px] font-medium leading-3 text-white">
          {lang === "ar" ? "تمت المشاهدة" : "Watched"}
        </span>
      )}
      {saved && (
        <span className="absolute top-2 end-2 z-10 flex items-center gap-1 rounded bg-black/60 px-1 py-[3px] text-[12px] font-medium leading-3 text-white group-hover:opacity-0">
          <WatchLaterIcon className="w-3 h-3" /> {lang === "ar" ? "محفوظ" : "Saved"}
        </span>
      )}
      {/*
        The two actions the reference offers from the thumbnail itself,
        so a video can be put aside without opening it or going through
        the overflow menu. They sit over the image on hover and replace
        the Saved badge while they are showing, because both want the
        same corner.

        Keyboard users reach these through the overflow menu, which
        carries the same two actions -- a control that only exists on
        hover is unreachable without a pointer, so it must not be the
        only route to anything.
      */}
      {layout === "grid" && (onSaveLater || id) && (
        <div className="pointer-events-none absolute top-2 end-2 z-20 flex flex-col gap-1 opacity-0 transition-opacity duration-100 group-hover:pointer-events-auto group-hover:opacity-100">
          {onSaveLater && (
            <button
              type="button"
              aria-label={saved ? t("removeFromWatchLater") : t("saveToWatchLater")}
              data-tip={saved ? t("removeFromWatchLater") : t("saveToWatchLater")}
              data-thumb-action="later"
              onClick={(e) => {
                e.stopPropagation();
                onSaveLater();
              }}
              className="grid h-8 w-8 place-items-center rounded-lg bg-black/80 text-white transition-colors hover:bg-black"
            >
              {saved ? <CheckIcon className="h-5 w-5" /> : <WatchLaterIcon className="h-5 w-5" />}
            </button>
          )}
          <button
            type="button"
            aria-label={t("addToQueue")}
            data-tip={t("addToQueue")}
            data-thumb-action="queue"
            onClick={(e) => {
              e.stopPropagation();
              appStore.addToQueue(video);
              notify(t("addedToQueueToast"));
            }}
            className="grid h-8 w-8 place-items-center rounded-lg bg-black/80 text-white transition-colors hover:bg-black"
          >
            <ListPlusIcon className="h-5 w-5" />
          </button>
        </div>
      )}
      {pct >= 2 && (
        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/30 z-10">
          <div
            className="h-full bg-yt-red transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );

  // YouTube's "compact" renderer — the one in the watch page's right rail.
  // It is a genuinely different component from the wide list row: a fixed
  // 168px thumbnail, 14px title and 12px metadata, and no channel avatar.
  // The wide `list` layout cannot stand in for it, because its `sm:w-64`
  // thumbnail is a *viewport* breakpoint and so stayed 256px wide inside the
  // 402px rail, starving the title column down to ~130px.
  if (layout === "compact") {
    return (
      <article
        ref={cardRef}
        onMouseEnter={handlePrefetch}
        className="rise group flex cursor-pointer gap-2"
        style={{ contentVisibility: "auto", containIntrinsicSize: "0 94px" }}
        onClick={() => onOpen(video)}
      >
        <div className="w-[168px] shrink-0">{thumb}</div>
        <div className="min-w-0 flex-1">
          <h3
            className={`line-clamp-2 text-sm font-medium leading-5 ${
              isWatched ? "opacity-60" : ""
            }`}
          >
            {video.title}
          </h3>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onChannel?.(video.uploaderUrl || "", video.uploaderName);
            }}
            className="mt-1 flex max-w-full items-center gap-1 text-xs leading-[18px] text-yt-sub hover:text-yt-text"
          >
            <span className="truncate">{video.uploaderName}</span>
            {video.uploaderVerified && <VerifiedIcon className="h-3 w-3 shrink-0 text-yt-sub" />}
          </button>
          {metaLine && <div className="text-xs leading-[18px] text-yt-sub">{metaLine}</div>}
        </div>
        <div className="self-start">{menu}</div>
      </article>
    );
  }

  if (layout === "list") {
    return (
      <article
        ref={cardRef}
        onMouseEnter={handlePrefetch}
        className="rise group cursor-pointer flex gap-3 sm:gap-4"
        style={{ contentVisibility: "auto", containIntrinsicSize: "0 140px" }}
        onClick={() => onOpen(video)}
      >
        <div className="w-40 sm:w-64 shrink-0">{thumb}</div>
        <div className="flex-1 min-w-0 py-0.5">
          <h3
            className={`yt-title sm:text-[18px] sm:leading-[26px] ${isWatched ? "opacity-60" : ""}`}
          >
            {video.title}
          </h3>
          {metaLine && <div className="yt-meta mt-1">{metaLine}</div>}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onChannel?.(video.uploaderUrl || "", video.uploaderName);
            }}
            className="yt-meta mt-2 flex items-center gap-2 hover:text-yt-text"
          >
            <Avatar
              src={video.uploaderAvatar}
              name={video.uploaderName}
              size="w-6 h-6 text-[11px]"
            />
            <span className="truncate">{video.uploaderName}</span>
            {video.uploaderVerified && (
              <VerifiedIcon className="w-3.5 h-3.5 shrink-0 text-yt-sub" />
            )}
          </button>
        </div>
        <div className="self-start">{menu}</div>
      </article>
    );
  }

  return (
    <article
      ref={cardRef}
      onMouseEnter={handlePrefetch}
      className="rise group cursor-pointer"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 300px" }}
      onClick={() => onOpen(video)}
    >
      {thumb}
      <div className="flex gap-3 mt-3">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onChannel?.(video.uploaderUrl || "", video.uploaderName);
          }}
          className="shrink-0"
          aria-label={video.uploaderName}
        >
          <Avatar src={video.uploaderAvatar} name={video.uploaderName} />
        </button>
        <div className="flex-1 min-w-0">
          <h3 className={`yt-title ${isWatched ? "opacity-60" : ""}`}>{video.title}</h3>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onChannel?.(video.uploaderUrl || "", video.uploaderName);
            }}
            className="yt-meta mt-1 flex max-w-full items-center gap-1 truncate hover:text-yt-text"
          >
            <span className="truncate">{video.uploaderName}</span>
            {video.uploaderVerified && (
              <VerifiedIcon className="w-3.5 h-3.5 shrink-0 text-yt-sub" />
            )}
          </button>
          {metaLine && <div className="yt-meta">{metaLine}</div>}
        </div>
        {menu}
      </div>
    </article>
  );
}

export function ChannelResultCard({
  channel,
  onOpen,
  subscribed,
  onToggleSub,
}: {
  channel: SearchChannel;
  onOpen: (id: string) => void;
  subscribed: boolean;
  onToggleSub: () => void;
}) {
  const { lang, t } = useLanguage();

  return (
    <article
      className="rise flex items-center gap-4 sm:gap-6 py-4 border-b border-yt-border cursor-pointer hover:bg-yt-surface/30 px-2 rounded-xl transition-colors"
      onClick={() => onOpen(channel.id)}
    >
      <div className="w-24 sm:w-40 flex justify-center shrink-0">
        <Avatar
          src={channel.avatar}
          name={channel.name}
          size="w-20 h-20 sm:w-28 sm:h-28 text-2xl"
        />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-[16px] sm:text-lg font-bold flex items-center gap-1.5 text-yt-text">
          <span className="truncate">{channel.name}</span>
          {channel.verified && <VerifiedIcon className="w-4 h-4 shrink-0 text-yt-sub" />}
        </h3>
        <p className="text-[13px] text-yt-sub mt-0.5">
          {channel.subscribers > 0
            ? `${fmtViews(channel.subscribers, lang)} ${t("subscribers")}`
            : lang === "ar"
              ? "قناة"
              : "Channel"}
        </p>
        {channel.description && (
          <p className="text-[13px] text-yt-sub mt-1.5 line-clamp-2 max-w-2xl">
            {channel.description}
          </p>
        )}
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleSub();
        }}
        className={`h-9 px-4 rounded-full text-sm font-bold shrink-0 transition-all ${
          subscribed
            ? "bg-yt-surface text-yt-text hover:bg-yt-hover"
            : "bg-yt-text text-yt-bg hover:bg-white/85"
        }`}
      >
        {subscribed ? t("subscribed") : t("subscribe")}
      </button>
    </article>
  );
}

export function PlaylistCard({
  playlist,
  onOpen,
  index = 0,
}: {
  playlist: SearchPlaylist;
  onOpen: (p: SearchPlaylist) => void;
  index?: number;
}) {
  const { lang } = useLanguage();

  return (
    <article
      className="rise group cursor-pointer"
      style={{ animationDelay: `${Math.min(index, 11) * 50}ms` }}
      onClick={() => onOpen(playlist)}
    >
      <div className="yt-thumb aspect-video">
        {playlist.thumbnail ? (
          <img
            src={playlist.thumbnail}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-yt-surface" />
        )}
        <div className="absolute inset-y-0 end-0 w-2/5 bg-black/70 flex flex-col items-center justify-center text-white">
          <SaveIcon className="w-5 h-5 mb-1" />
          <span className="font-bold text-sm">{playlist.videoCount || ""}</span>
          <span className="text-[11px]">{lang === "ar" ? "فيديو" : "videos"}</span>
        </div>
      </div>
      <h3 className="yt-title mt-3">{playlist.title}</h3>
      <p className="yt-meta mt-1">
        {playlist.uploaderName || (lang === "ar" ? "قائمة تشغيل" : "Playlist")}
      </p>
    </article>
  );
}

export function ShortsShelf({
  items,
  onOpen,
}: {
  items: PipedVideo[];
  onOpen: (i: number) => void;
}) {
  const { lang, t } = useLanguage();
  if (!items.length) return null;

  return (
    <section
      id="shorts-shelf"
      /* Full-width child of the feed grid, so it breaks the row cleanly. */
      className="rise col-span-full my-2 py-4 border-y border-yt-border"
    >
      <div className="flex items-center gap-2.5 mb-4 px-0.5">
        <ShortsGlyph className="w-7 h-7 text-yt-red" />
        <h2 className="font-bold text-xl">{t("shorts")}</h2>
      </div>
      <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x pb-1">
        {items.map((s, i) => (
          <button
            key={s.url}
            onClick={() => onOpen(i)}
            className="group shrink-0 w-[168px] sm:w-[190px] snap-start text-start"
          >
            <div className="yt-thumb aspect-[9/16]">
              <img
                src={s.thumbnail}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 end-2 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
                <ShortsGlyph className="w-3 h-3 text-yt-red" />
                {fmtViews(s.views, lang)}
              </span>
              {/*
                The scrim wraps the title rather than sitting beside it, so
                the text is readable even when the thumbnail never arrives.
                As siblings, a failed image left white text on a pale grey
                placeholder.
              */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2 pt-8 pb-2">
                <span className="line-clamp-2 text-[13px] leading-snug font-medium text-white">
                  {s.title}
                </span>
              </div>
            </div>
            <p className="text-[13px] text-yt-sub mt-2 truncate">{s.uploaderName}</p>
          </button>
        ))}
      </div>
    </section>
  );
}

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="yt-grid mt-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-video rounded-xl bg-yt-surface" />
          <div className="flex gap-3 mt-3">
            <div className="w-9 h-9 rounded-full bg-yt-surface shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-yt-surface rounded w-full" />
              <div className="h-3.5 bg-yt-surface rounded w-2/3" />
              <div className="h-3 bg-yt-surface rounded w-1/3" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="rise flex flex-col items-center justify-center py-24 text-center px-4">
      <div className="w-20 h-20 rounded-full bg-yt-surface grid place-items-center mb-5">
        <AlertIcon className="w-9 h-9 text-red-400" />
      </div>
      <h3 className="text-lg font-medium">{t("loadError")}</h3>
      {/* Only show the detail line when it actually says something new —
          falling back to t("loadError") printed the heading twice. */}
      {message && message !== t("loadError") && (
        <p className="mt-1 max-w-sm text-sm text-yt-sub">{message}</p>
      )}
      <button
        onClick={onRetry}
        className="mt-5 flex h-10 items-center gap-2 rounded-full bg-yt-text px-6 text-sm font-medium text-yt-bg hover:bg-white/85"
      >
        <RefreshIcon className="w-4 h-4" /> {t("retry")}
      </button>
    </div>
  );
}

export function EmptyState({ title, message }: { title?: string; message?: string }) {
  const { t } = useLanguage();
  return (
    <div className="rise flex flex-col items-center justify-center py-24 text-center">
      <div className="w-20 h-20 rounded-full bg-yt-surface grid place-items-center mb-5">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="w-9 h-9 text-yt-sub"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </div>
      <h3 className="text-lg font-bold">{title || t("nothingHere")}</h3>
      <p className="text-yt-sub text-sm mt-1 max-w-xs">{message || t("noResultsSuggestion")}</p>
    </div>
  );
}
