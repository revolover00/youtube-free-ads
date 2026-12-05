import { useEffect, useRef, useMemo, useState } from "react";
import { useAppStore } from "../lib/appStore";
import { useLanguage } from "../lib/i18n";
import { mirrorSources, type MirrorSource } from "../lib/mirror";
import {
  DEFAULT_EMBED_HOST,
  embedIsUnreachable,
  forgetReach,
  pickEmbedHost,
  probeReach,
  reachReport,
  rememberEmbedHost,
  storedEmbedHost,
  type EmbedHost,
  type ReachReport,
} from "../lib/reach";

/** YouTube iframe player states we act on. */
const PLAYER_PLAYING = 1;
const PLAYER_BUFFERING = 3;

interface Props {
  videoId: string;
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
  controls?: boolean;
  className?: string;
  title?: string;
  startTime?: number;
  onTimeUpdate?: (currentTime: number) => void;
  onEnded?: () => void;
}

/**
 * Clean, Genuine YouTube Player
 * Directly uses YouTube's official player engine and UI controls
 * Ensures 100% authenticity, zero duplicate layers, and zero sync bugs.
 */
export default function YouTubePlayer({
  videoId,
  autoplay = false,
  muted = false,
  loop = false,
  controls = true,
  className = "w-full h-full",
  title = "مشغّل الفيديو",
  startTime,
  onTimeUpdate,
  onEnded,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { backgroundPlay, preferredQuality } = useAppStore();
  const { lang, t, isAr } = useLanguage();

  /*
    Which YouTube hostname this network is willing to reach. Both hosts serve
    the identical player, and filters routinely carry only the obvious name,
    so this is the difference between a black rectangle and a video. See
    src/lib/reach.ts for what is measured and why.
  */
  const [host, setHost] = useState<EmbedHost>(() => storedEmbedHost() ?? DEFAULT_EMBED_HOST);
  const [reach, setReach] = useState<ReachReport | null>(null);
  const [announceHost, setAnnounceHost] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [reprobing, setReprobing] = useState(false);
  /*
    When neither embed host answers, the embed is not coming back and the
    only remaining source of bytes is a front-end the user's own network can
    still reach. Candidates are walked in order and the <video> element has
    the final say -- see src/lib/mirror.ts for why this is what is left.
  */
  const [sources, setSources] = useState<MirrorSource[]>([]);
  const [sourceStep, setSourceStep] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searchDone, setSearchDone] = useState(false);

  const hostRef = useRef(host);
  const reachRef = useRef<ReachReport | null>(null);
  const sawPlayerRef = useRef(false);
  /*
    Last state the embed reported. YouTube's values: -1 unstarted, 0 ended,
    1 playing, 2 paused, 3 buffering, 5 cued. Background play needs this:
    without it there is no way to tell "the browser paused this because the
    tab went away" from "the user pressed pause".
  */
  const playerStateRef = useRef<number>(-1);
  const triedFallbackRef = useRef(false);

  const switchHost = (next: EmbedHost, announce: boolean) => {
    hostRef.current = next;
    setHost(next);
    setAnnounceHost(announce);
  };

  const initialStartTime = useRef<{ id: string; time: number | undefined }>({
    id: videoId,
    time: startTime,
  });

  if (initialStartTime.current.id !== videoId) {
    initialStartTime.current = { id: videoId, time: startTime };
  }

  // Handle postMessage to receive playback progress from YouTube JS API
  useEffect(() => {
    const handleMsg = (e: MessageEvent) => {
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (!data) return;

        /*
          Proof that the embed actually booted, which a reachability probe
          cannot give us: a filter that answers with a block page instead of
          dropping the connection looks perfectly reachable. Only our own
          iframe counts -- shot mode runs a second player, and the harness
          simulates progress from the page itself.
        */
        if (e.source && e.source === iframeRef.current?.contentWindow) {
          sawPlayerRef.current = true;
          // A host is only worth remembering once it has spoken to us.
          if (hostRef.current !== DEFAULT_EMBED_HOST) rememberEmbedHost(hostRef.current);
        }

        if (data.event === "infoDelivery" && data.info) {
          const info = data.info;
          if (typeof info.currentTime === "number") {
            onTimeUpdate?.(info.currentTime);
          }
          if (typeof info.playerState === "number") {
            playerStateRef.current = info.playerState;
          }
          if (info.playerState === 0) {
            onEnded?.();
          }
          window.dispatchEvent(new CustomEvent("yt:player-info", { detail: info }));
        } else if (data.event === "onStateChange") {
          const next = typeof data.info === "number" ? data.info : data.data;
          if (typeof next === "number") {
            playerStateRef.current = next;
          }
          if (data.info === 0 || data.data === 0 || data.playerState === 0) {
            onEnded?.();
          }
        }
      } catch {
        // Ignore non-json messages
      }
    };

    window.addEventListener("message", handleMsg);
    return () => window.removeEventListener("message", handleMsg);
  }, [onTimeUpdate, onEnded]);

  /*
    Measure the network once per session and move the player to whichever
    host answers. Nothing is guessed: an unmeasured host is never a reason to
    move, and if this origin itself is unreachable the whole measurement is
    discarded rather than blamed on a YouTube filter.
  */
  useEffect(() => {
    let alive = true;
    void reachReport(videoId).then((report) => {
      if (!alive) return;
      reachRef.current = report;
      setReach(report);
      const pick = pickEmbedHost(report);
      if (pick && pick !== hostRef.current) switchHost(pick, pick !== DEFAULT_EMBED_HOST);
    });
    return () => {
      alive = false;
    };
  }, [videoId, attempt]);

  /*
    Second line of detection. A network that answers blocked names with a
    block page probes as reachable, so silence from the player is the only
    remaining signal. The alternate host serves the identical player, so
    trying it costs a dead embed nothing -- and a live one is never touched,
    because a live one has been sending messages all along.
  */
  useEffect(() => {
    sawPlayerRef.current = false;
    const timer = window.setTimeout(() => {
      if (sawPlayerRef.current || triedFallbackRef.current) return;
      if (hostRef.current !== DEFAULT_EMBED_HOST) return;
      if (reachRef.current?.nocookie === "blocked") return;
      triedFallbackRef.current = true;
      switchHost("www.youtube-nocookie.com", true);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [videoId, host, attempt]);

  // The notice is for the moment of the switch, not for the whole session.
  useEffect(() => {
    if (!announceHost) return undefined;
    const timer = window.setTimeout(() => setAnnounceHost(false), 6000);
    return () => window.clearTimeout(timer);
  }, [announceHost]);

  // Activate YouTube JS API listening on load
  const handleIframeLoad = () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
        "*",
      );
    }
  };

  // Background play support: keep audio running if enabled.
  // NOTE: a cleanup returned from an event handler is thrown away by the DOM,
  // so the retry timers have to be owned by the effect itself.
  useEffect(() => {
    const timers: number[] = [];

    const play = () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "playVideo", args: [] }),
        "*",
      );
    };

    const handleVisibility = () => {
      if (!backgroundPlay) return;
      if (document.visibilityState !== "hidden") return;
      if (!iframeRef.current?.contentWindow) return;
      /*
        Only keep playing something that was already playing. This used to
        fire unconditionally, so pausing a video and switching tabs started
        it again -- the feature is "do not let the browser stop my audio",
        never "overrule the pause button". Buffering counts as playing;
        paused, ended, cued and unstarted do not.
      */
      const st = playerStateRef.current;
      if (st !== PLAYER_PLAYING && st !== PLAYER_BUFFERING) return;
      play();
      timers.push(window.setTimeout(play, 200), window.setTimeout(play, 600));
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [backgroundPlay]);

  // Media Session API for lock screen and system media keys
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || "فيديو",
      artist: t ? t("brandName") : "youtubiy",
      artwork: [
        {
          src: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          sizes: "480x360",
          type: "image/jpeg",
        },
        {
          src: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
          sizes: "1280x720",
          type: "image/jpeg",
        },
      ],
    });

    navigator.mediaSession.setActionHandler("play", () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "playVideo", args: [] }),
        "*",
      );
    });

    navigator.mediaSession.setActionHandler("pause", () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
        "*",
      );
    });

    navigator.mediaSession.setActionHandler("seekto", (details) => {
      if (details.seekTime != null) {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: "command", func: "seekTo", args: [details.seekTime, true] }),
          "*",
        );
      }
    });

    return () => {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("seekto", null);
    };
  }, [videoId, title, t]);

  /*
    Collect every source worth trying, once, as soon as it is known that no
    embed host will answer. The Piped instances are asked in parallel -- five
    stacked timeouts would be half a minute of nothing on screen -- and the
    Invidious URLs need no asking at all.
  */
  useEffect(() => {
    if (!embedIsUnreachable(reach)) return undefined;
    let alive = true;
    setSearching(true);
    setSearchDone(false);
    void mirrorSources(videoId)
      .then((list) => {
        if (!alive) return;
        setSources(list);
        setSourceStep(0);
      })
      .finally(() => {
        if (!alive) return;
        setSearching(false);
        setSearchDone(true);
      });
    return () => {
      alive = false;
    };
  }, [reach, videoId]);

  // A new video starts the search over.
  useEffect(() => {
    setSources([]);
    setSearchDone(false);
    setSourceStep(0);
  }, [videoId]);

  // YouTube IFrame URL parameters
  const params = useMemo(() => {
    const p = new URLSearchParams({
      autoplay: autoplay ? "1" : "0",
      mute: muted ? "1" : "0",
      controls: controls ? "1" : "0",
      playsinline: "1",
      rel: "0",
      modestbranding: "1",
      hl: lang || "ar",
      origin: typeof window !== "undefined" ? window.location.origin : "",
      iv_load_policy: "3",
      disablekb: "0",
      fs: "1",
      enablejsapi: "1",
      widgetid: "1",
    });
    if (preferredQuality && preferredQuality !== "auto") {
      p.set("vq", preferredQuality);
    }
    if (initialStartTime.current.time && initialStartTime.current.time > 0) {
      p.set("start", String(Math.floor(initialStartTime.current.time)));
    }
    if (loop) {
      p.set("loop", "1");
      p.set("playlist", videoId);
    }
    return p;
  }, [videoId, autoplay, muted, controls, lang, loop, preferredQuality]);

  const blocked = embedIsUnreachable(reach);

  const retry = () => {
    if (reprobing) return;
    setReprobing(true);
    forgetReach();
    triedFallbackRef.current = false;
    void probeReach(videoId)
      .then((report) => {
        reachRef.current = report;
        setReach(report);
        const pick = pickEmbedHost(report);
        if (pick) switchHost(pick, pick !== DEFAULT_EMBED_HOST);
        // Remount the embed even when the host is unchanged: the point of a
        // retry is that the network may have changed under it.
        setAttempt((n) => n + 1);
      })
      .finally(() => setReprobing(false));
  };

  const current = sources[sourceStep] ?? null;
  const exhausted = searchDone && !searching && sourceStep >= sources.length;

  return (
    <div className={`relative bg-black overflow-hidden select-none ${className}`}>
      {/*
        A blocked embed is not worth rendering: it would sit there as a dead
        rectangle stealing the space the working player needs.
      */}
      {!blocked && (
        <iframe
          ref={iframeRef}
          key={`${videoId}-${autoplay}-${muted}-${host}-${attempt}`}
          className="w-full h-full border-0 pointer-events-auto"
          src={`https://${host}/embed/${videoId}?${params.toString()}`}
          title={title}
          loading="lazy"
          onLoad={handleIframeLoad}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          allowFullScreen
        />
      )}

      {/*
        The same video, from a front-end this network can still reach. The
        element is the arbiter: if it cannot play what an instance handed
        over, the next source is tried, which is the only test of a public
        instance that can be run from here.
      */}
      {blocked && current && (
        <video
          key={current.url}
          data-mirror-player
          data-mirror-instance={current.instance}
          src={current.url}
          className="h-full w-full bg-black"
          controls
          playsInline
          autoPlay={autoplay}
          onError={() => setSourceStep((n) => n + 1)}
        />
      )}

      {blocked && !current && !exhausted && (
        <div
          data-mirror-searching
          className="absolute inset-0 grid place-items-center px-6 text-center text-[13px] leading-[19px] text-yt-sub"
        >
          {isAr
            ? "يوتيوب متحجوب على الشبكة دي — بدوّر على مصدر تاني يشغّل الفيديو…"
            : "YouTube is blocked on this network — looking for another source for this video…"}
        </div>
      )}

      {/*
        The switch already happened and the video is playing; this only says
        why the player came from somewhere else. It leaves on its own, and it
        never takes a tap away from the player.
      */}
      {announceHost && !blocked && (
        <div
          data-reach-notice
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-3 py-1.5 text-[12px] leading-[17px] text-yt-text"
        >
          {isAr
            ? "يوتيوب متحجوب على الشبكة دي — بشغّله من نطاق يوتيوب التاني"
            : "YouTube is blocked on this network — playing from YouTube's other domain"}
        </div>
      )}

      {/*
        Both embed hosts are gone, so there is no player to show and no point
        pretending otherwise. What is left is naming the block precisely and
        handing over the fix that matches it: a DNS-level filter is the common
        shape of this, and it is the one the user can actually undo.
      */}
      {blocked && current && (
        <div
          data-mirror-note
          className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/80 px-3 py-1.5 text-[12px] leading-[17px] text-yt-text"
        >
          {isAr
            ? `يوتيوب متحجوب — الفيديو جاي من ${current.instance}`
            : `YouTube is blocked — this video is coming from ${current.instance}`}
        </div>
      )}

      {blocked && exhausted && (
        <div
          data-reach-blocked
          data-theme="dark"
          dir={isAr ? "rtl" : "ltr"}
          /*
            The player box is black in both themes, so anything shown in
            place of the video has to be too. On yt-bg this went near-white
            in light theme and the video frame turned into a white hole.
          */
          className="absolute inset-0 grid place-items-center overflow-auto bg-[#0f0f0f]/95 px-4 py-5 text-yt-text"
        >
          <div className="max-w-[460px] text-center">
            <p className="text-[15px] font-medium leading-[22px] text-yt-text">
              {isAr
                ? "الشبكة دي بتحجب مصدر الفيديو نفسه"
                : "This network is blocking the video host itself"}
            </p>
            <p className="mt-1.5 text-[13px] leading-[19px] text-yt-sub">
              {isAr
                ? "جرّبت النطاقين اللي بيشغّلوا الفيديو — youtube.com و youtube-nocookie.com — وبعدين جرّبت كل المرايا العامة اللي ممكن تجيب الفيديو من غير يوتيوب، ومحدش منهم رد. والموقع ده نفسه شغّال عادي، يعني الحجب في الشبكة بتاعتك مش في التطبيق."
                : "Both hosts that can play the video — youtube.com and youtube-nocookie.com — refused, and so did every public mirror that could have served it another way. This site itself loads fine, so the block is on your network, not in this app."}
            </p>
            <div className="mt-3 rounded-lg bg-yt-surface px-3 py-2.5 text-start">
              <p className="text-[13px] font-medium leading-[18px] text-yt-text">
                {isAr
                  ? "أكتر حاجة بتحل ده: غيّر الـ DNS"
                  : "The fix that usually works: change your DNS"}
              </p>
              <p className="mt-1 text-[12px] leading-[17px] text-yt-sub">
                {isAr
                  ? "أغلب الحجب من ده بيكون على مستوى الـ DNS. على أندرويد: الإعدادات ← الشبكة ← Private DNS ← اكتب one.one.one.one. على ويندوز: إعدادات الشبكة ← DNS يدوي ← 1.1.1.1 و 1.0.0.1. لو الحجب على مستوى العنوان نفسه مش هيكفي، وساعتها محتاج VPN."
                  : "Most blocks of this shape are at the DNS level. On Android: Settings → Network → Private DNS → enter one.one.one.one. On Windows: network settings → manual DNS → 1.1.1.1 and 1.0.0.1. If the block is at the address level this will not be enough, and a VPN is the remaining option."}
              </p>
            </div>
            {reach?.thumbs === "blocked" && (
              <p className="mt-2 text-[12px] leading-[17px] text-yt-sub">
                {isAr
                  ? "وكمان i.ytimg.com متحجوب، فصور الفيديوهات نفسها مش هتظهر."
                  : "i.ytimg.com is blocked too, which is why the thumbnails are missing as well."}
              </p>
            )}
            <button
              type="button"
              onClick={retry}
              disabled={reprobing}
              className="mt-3 inline-flex h-9 items-center rounded-full bg-yt-text px-4 text-[13px] font-medium text-yt-bg hover:bg-white disabled:opacity-50"
            >
              {reprobing
                ? isAr
                  ? "بقيس الشبكة…"
                  : "Testing the network…"
                : isAr
                  ? "قِس الشبكة تاني"
                  : "Test the network again"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
