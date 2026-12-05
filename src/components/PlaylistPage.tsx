import { useEffect, useState } from "react";
import { PlayCircleIcon, SaveIcon, ShuffleIcon, TrashIcon } from "./yt-icons";
import { useQuery, keepPreviousData } from "@tanstack/react-query";

import { getPlaylist } from "../lib/api";
import { getMeta, getCustomPlaylists, removeFromPlaylist } from "../lib/store";
import type { PipedVideo, PlaylistData, UserPlaylist } from "../lib/types";
import { EmptyState, ErrorState, SkeletonGrid, VideoCard } from "./Feed";
import { useLanguage } from "../lib/i18n";

interface Props {
  playlistId: string;
  title?: string;
  onOpen: (v: PipedVideo) => void;
  onChannel: (id: string, name: string) => void;
  notify: (m: string) => void;
  onDismiss: (id: string) => void;
  isSaved: (id: string) => boolean;
  onSaveLater: (id: string) => void;
  onAddToPlaylist: (v: PipedVideo) => void;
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

export default function PlaylistPage(props: Props) {
  const { playlistId } = props;
  const { t, isAr } = useLanguage();
  const [customData, setCustomData] = useState<UserPlaylist | null>(null);
  const [customError, setCustomError] = useState(false);

  const isCustom = playlistId.startsWith("pl_");

  const {
    data,
    isPending: loading,
    isError: queryError,
    refetch,
  } = useQuery({
    queryKey: ["playlist", playlistId],
    queryFn: () => getPlaylist(playlistId),
    placeholderData: keepPreviousData,
    enabled: !isCustom && !!playlistId,
  });

  useEffect(() => {
    if (isCustom) {
      setCustomError(false);
      getCustomPlaylists().then((lists) => {
        const pl = lists.find((p) => p.id === playlistId);
        if (pl) {
          setCustomData(pl);
        } else {
          setCustomError(true);
        }
      });
    } else {
      setCustomData(null);
    }
  }, [playlistId, isCustom]);

  const error = isCustom ? customError : queryError;

  if (error) {
    return (
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 pt-6">
        <ErrorState
          onRetry={() => void refetch()}
          message={
            isAr ? "تعذّر فتح قائمة التشغيل، حاول مرة أخرى." : "Failed to open playlist, try again."
          }
        />
      </div>
    );
  }

  if (!data && !customData) {
    return (
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 pt-6">
        <SkeletonGrid count={6} />
      </div>
    );
  }

  const list = customData ? idsToVideos(customData.videoIds) : data!.videos;
  const title = customData?.title || data?.title || props.title;
  const thumbnail = customData?.thumbnail || data?.thumbnail;
  const uploader = customData ? (isAr ? "قائمة مخصصة" : "Custom Playlist") : data?.uploaderName;
  const videoCount = customData ? customData.videoIds.length : data?.videoCount || list.length;

  const handleRemove = async (videoId: string) => {
    if (!customData) return;
    await removeFromPlaylist(customData.id, videoId);
    setCustomData((prev) =>
      prev ? { ...prev, videoIds: prev.videoIds.filter((id) => id !== videoId) } : null,
    );
    props.notify(isAr ? "تمت الإزالة من القائمة" : "Removed from playlist");
  };

  return (
    <div className="max-w-[1400px] mx-auto px-3 sm:px-6 pt-4 lg:pt-6 flex flex-col lg:flex-row gap-6">
      <aside className="lg:w-80 shrink-0">
        {/*
          This panel stays dark in both themes, the way the reference does
          it -- the blurred artwork needs a dark bed to read against. It
          declares its own theme so the tokens inside resolve dark on a
          light page instead of going white-on-white.
        */}
        <div
          data-theme="dark"
          className="relative overflow-hidden rounded-xl bg-[#1f1f1f] p-5 text-yt-text lg:sticky lg:top-[72px]"
        >
          {thumbnail && (
            <img
              src={thumbnail}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-xl"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/50 to-black/30" />
          <div className="relative">
            <SaveIcon className="w-9 h-9 mb-4" />
            <h1 className="font-bold text-2xl leading-tight line-clamp-3">{title}</h1>
            <p className="mt-2 text-sm text-yt-sub">
              {uploader ? `${uploader} · ` : ""}
              {videoCount} {isAr ? "فيديو" : "videos"}
            </p>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => list[0] && props.onOpen(list[0])}
                disabled={!list.length}
                className="flex h-9 flex-1 items-center justify-center gap-2 rounded-full bg-yt-text text-sm font-medium text-yt-bg disabled:opacity-50"
              >
                <PlayCircleIcon className="w-4 h-4" /> {isAr ? "تشغيل الكل" : "Play all"}
              </button>
              <button
                onClick={() =>
                  list.length && props.onOpen(list[Math.floor(Math.random() * list.length)])
                }
                disabled={!list.length}
                className="grid h-9 w-9 place-items-center rounded-full bg-yt-hover disabled:opacity-50"
                aria-label={isAr ? "ترتيب عشوائي" : "Shuffle"}
              >
                <ShuffleIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        {list.length === 0 ? (
          <EmptyState
            message={isAr ? "لا توجد مقاطع في هذه القائمة." : "No videos in this playlist."}
          />
        ) : (
          /*
            Playlist rows are the compact renderer, not the wide search row.
            `list` is tuned for search results -- a 256px thumbnail and an
            18px title -- which made every row 142px tall here, roughly half
            again what the reference uses for a queue.
          */
          <div className="space-y-2">
            {list.map((v, i) => (
              <div key={v.url} className="group flex items-center gap-2">
                <span className="w-6 shrink-0 text-center text-sm text-yt-sub tabular-nums">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <VideoCard
                    video={v}
                    index={i}
                    layout="compact"
                    onOpen={props.onOpen}
                    onChannel={props.onChannel}
                    notify={props.notify}
                    onDismiss={props.onDismiss}
                    saved={props.isSaved(v.url.split("v=")[1] || "")}
                    onSaveLater={() => props.onSaveLater(v.url.split("v=")[1] || "")}
                    onAddToPlaylist={() => props.onAddToPlaylist(v)}
                  />
                </div>
                {isCustom && (
                  <button
                    onClick={() => handleRemove(v.url.split("v=")[1])}
                    className="w-9 h-9 rounded-full hover:bg-yt-surface grid place-items-center shrink-0 text-yt-sub opacity-0 group-hover:opacity-100 transition-opacity"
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
