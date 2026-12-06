import { useEffect, useRef, useState } from "react";
import {
  CloseIcon,
  CommentIcon,
  FullscreenIcon,
  MusicIcon,
  ShareIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from "./yt-icons";
import { getStreams } from "../lib/api";
import { fmtViews, videoIdFromUrl } from "../lib/format";
import { addHistory, setMeta } from "../lib/store";
import type { PipedVideo } from "../lib/types";
import { Avatar } from "./Feed";
import YouTubePlayer from "./YouTubePlayer";
import { ShortsIcon } from "./icons";
import { useLanguage } from "../lib/i18n";

interface Props {
  items: PipedVideo[];
  startIndex: number;
  onClose: () => void;
  notify: (m: string) => void;
  /** Open the current short in the full watch page. */
  onOpenWatch?: (v: PipedVideo) => void;
}

export default function ShortsViewer({ items, startIndex, onClose, notify, onOpenWatch }: Props) {
  const { t } = useLanguage();
  const [active, setActive] = useState(startIndex);
  const [likes, setLikes] = useState<Record<string, boolean>>({});
  const [muted, setMuted] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.scrollTop = startIndex * el.clientHeight;
  }, [startIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      const el = containerRef.current;
      if (!el) return;
      if (e.key === "ArrowDown") el.scrollBy({ top: el.clientHeight, behavior: "smooth" });
      if (e.key === "ArrowUp") el.scrollBy({ top: -el.clientHeight, behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const onScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    setActive(Math.round(el.scrollTop / el.clientHeight));
  };

  return (
    <div
      data-shorts-viewer
      data-theme="dark"
      className="fixed inset-0 z-[80] flex flex-col bg-black"
    >
      <div className="h-14 shrink-0 flex items-center justify-between px-3 text-white">
        <div className="flex items-center gap-2">
          <ShortsIcon className="w-7 h-7 text-yt-red" />
          <span className="font-bold text-lg">{t("shorts")}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setMuted((m) => !m)}
            className="w-10 h-10 rounded-full hover:bg-white/10 grid place-items-center"
            aria-label={t("sound")}
          >
            {muted ? (
              <VolumeOffIcon className="w-5 h-5 opacity-60" />
            ) : (
              <VolumeOnIcon className="w-5 h-5" />
            )}
          </button>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-white/10 grid place-items-center"
            aria-label={t("close")}
          >
            <CloseIcon className="w-6 h-6" />
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        onScroll={onScroll}
        className="flex-1 overflow-y-auto snap-y snap-mandatory no-scrollbar"
      >
        {items.map((s, i) => (
          <ShortItem
            key={s.url}
            video={s}
            active={active === i}
            muted={muted}
            liked={!!likes[videoIdFromUrl(s.url)]}
            onLike={() => {
              const id = videoIdFromUrl(s.url);
              setLikes((p) => ({ ...p, [id]: !p[id] }));
            }}
            notify={notify}
            onOpenWatch={onOpenWatch}
          />
        ))}
      </div>

      <div className="hidden sm:flex absolute end-3 top-1/2 -translate-y-1/2 flex-col gap-1.5">
        {items.map((_, i) => (
          <span
            key={i}
            className={`w-1.5 rounded-full transition-all duration-300 ${active === i ? "h-5 bg-white" : "h-1.5 bg-white/30"}`}
          />
        ))}
      </div>
    </div>
  );
}

function ShortItem({
  video,
  active,
  muted,
  liked,
  onLike,
  notify,
  onOpenWatch,
}: {
  video: PipedVideo;
  active: boolean;
  muted: boolean;
  liked: boolean;
  onLike: () => void;
  notify: (m: string) => void;
  onOpenWatch?: (v: PipedVideo) => void;
}) {
  const { t, lang } = useLanguage();
  const id = videoIdFromUrl(video.url);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const row = { video_id: id, watched_at: new Date().toISOString() };
    addHistory(row);
    window.dispatchEvent(new CustomEvent("yt:history", { detail: row }));
    getStreams(id)
      .then((d) => {
        if (!alive) return;
        setMeta(id, {
          title: d.title,
          thumbnail: video.thumbnail,
          uploaderName: d.uploader,
          uploaderAvatar: d.uploaderAvatar,
          duration: video.duration,
        });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [active, id, video]);

  /*
    One rail, rendered in one of two places. On a phone there is no room
    beside the video so it overlays the bottom-right, exactly like the real
    app. On anything wider it sits outside the frame: the frame is
    `overflow-hidden`, so an overlaid rail there does not just look wrong,
    it covers the video and whatever the player is showing.
  */
  const rail = (onVideo: boolean) => (
    <>
      <RailBtn
        onVideo={onVideo}
        icon={<ThumbUpIcon className={`w-6 h-6 ${liked ? "fill-current" : ""}`} />}
        count={fmtViews(liked ? 12000 : 11000, lang)}
        active={liked}
        onClick={onLike}
        label={t("like")}
      />
      <RailBtn
        onVideo={onVideo}
        icon={<ThumbDownIcon className="w-6 h-6" />}
        count={t("dislike")}
        onClick={() => notify(t("thanksForFeedbackToast"))}
        label={t("dislike")}
      />
      <RailBtn
        onVideo={onVideo}
        icon={<CommentIcon className="w-6 h-6" />}
        count="340"
        onClick={() => notify(t("commentsSoonToast"))}
        label={t("comments")}
      />
      <RailBtn
        onVideo={onVideo}
        icon={<ShareIcon className="w-6 h-6" />}
        count={t("share")}
        onClick={() => notify(t("linkCopied"))}
        label={t("share")}
      />
      {onOpenWatch && (
        <RailBtn
          onVideo={onVideo}
          icon={<FullscreenIcon className="w-6 h-6" />}
          onClick={() => onOpenWatch(video)}
          label={t("watchFullVideo")}
        />
      )}
    </>
  );
  const railOverlay = (
    <div className="sm:hidden absolute end-2 bottom-3 flex flex-col items-center gap-4">
      {rail(true)}
    </div>
  );

  return (
    <div className="h-full snap-start flex items-center justify-center gap-3 py-1">
      <div className="relative h-full max-h-[calc(100vh-8rem)] aspect-[9/16] max-w-full rounded-xl overflow-hidden bg-yt-raised">
        {active && !failed ? (
          <YouTubePlayer
            videoId={id}
            autoplay
            muted={muted}
            loop
            className="w-full h-full"
            title={video.title}
          />
        ) : (
          <img src={video.thumbnail} alt="" className="w-full h-full object-cover" />
        )}
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none" />

        <div className="absolute bottom-3 start-3 end-16 sm:end-3 text-white">
          <div className="flex items-center gap-2.5 mb-2">
            <Avatar src={video.uploaderAvatar} name={video.uploaderName} size="w-8 h-8 text-xs" />
            <span className="text-sm font-bold truncate">{video.uploaderName}</span>
          </div>
          <p className="text-sm font-medium leading-snug line-clamp-2">{video.title}</p>
          <div className="flex items-center gap-2 mt-2 text-xs">
            <MusicIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate opacity-90">
              {fmtViews(video.views, lang)} {t("views")} · {t("originalAudio")}
            </span>
          </div>
        </div>

        {railOverlay}
      </div>

      <div className="hidden sm:flex flex-col items-center gap-4 self-end pb-3">{rail(false)}</div>
    </div>
  );
}

function RailBtn({
  icon,
  count,
  onClick,
  active,
  label,
  onVideo,
}: {
  icon: React.ReactNode;
  count?: string;
  onClick: () => void;
  active?: boolean;
  label: string;
  /** True when the button is drawn over the video, false when beside it. */
  onVideo: boolean;
}) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 group" aria-label={label}>
      <span
        className={`grid h-12 w-12 place-items-center rounded-full text-white transition-colors ${
          active
            ? "bg-white/20"
            : onVideo
              ? "bg-black/40 hover:bg-black/60"
              : "bg-white/10 hover:bg-white/20"
        }`}
      >
        {icon}
      </span>
      {count && <span className="text-[11px] font-medium text-white drop-shadow">{count}</span>}
    </button>
  );
}
