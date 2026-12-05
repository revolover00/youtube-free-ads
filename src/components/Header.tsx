import { useEffect, useRef, useState } from "react";
import {
  BackIcon,
  BellIcon,
  CloseIcon,
  CloudIcon,
  CreateIcon,
  ForwardIcon,
  GlobeIcon,
  LiveIcon,
  MenuIcon,
  MicIcon,
  MoreIcon,
  MoreVerticalIcon,
  PenIcon,
  RefreshIcon,
  SearchIcon,
  SettingsIcon,
  SignInIcon,
  SignOutIcon,
  SourceMarkIcon,
  SparkleIcon,
  SpinnerIcon,
  TrendUpIcon,
  UserIcon,
  VideoIcon,
} from "./yt-icons";
import { LogoIcon } from "./icons";
import { suggestions } from "../lib/api";
import { getSubscriptions, getNotifications, markNotificationAsRead } from "../lib/store";
import { refreshNotifications } from "../lib/notifications";
import { fmtDuration } from "../lib/format";
import type { PipedVideo, AppNotification } from "../lib/types";
import { useLanguage } from "../lib/i18n";
import { useAuth } from "../lib/AuthContext";
import { YouTubeImportModal } from "./YouTubeImportModal";

interface Props {
  onToggleSidebar: () => void;
  onHome: () => void;
  inWatch: boolean;
  onBack: () => void;
  onSearch: (q: string) => void;
  /** fired while typing (debounced) so results update live */
  onLiveSearch?: (q: string) => void;
  onOpenSettings?: () => void;
  searchQuery?: string;
}

interface Notif {
  video: PipedVideo;
  channel: string;
}

export default function Header({
  onToggleSidebar,
  onHome,
  inWatch,
  onBack,
  onSearch,
  onLiveSearch,
  onOpenSettings,
  searchQuery,
}: Props) {
  const { lang, setLang, t, isAr } = useLanguage();
  const { user, signIn, signOut, importingYouTube, syncYouTubeData, lastImportResult } = useAuth();
  const [showImportModal, setShowImportModal] = useState(false);
  const [query, setQuery] = useState(searchQuery || "");
  const [mobileSearch, setMobileSearch] = useState(false);
  const [popover, setPopover] = useState<"create" | "bell" | "account" | null>(null);
  const [focused, setFocused] = useState(false);
  const [sugg, setSugg] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const [listening, setListening] = useState(false);
  const [notifs, setNotifs] = useState<AppNotification[] | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifsErr, setNotifsErr] = useState(false);
  const blurTimer = useRef<number | null>(null);
  const suggTimer = useRef<number | null>(null);

  useEffect(() => {
    if (searchQuery !== undefined) {
      setQuery(searchQuery);
    }
  }, [searchQuery]);

  // live search suggestions (debounced)
  useEffect(() => {
    const q = query.trim();
    setActive(-1);
    if (!q) {
      setSugg([]);
      return;
    }
    if (suggTimer.current) window.clearTimeout(suggTimer.current);
    suggTimer.current = window.setTimeout(async () => {
      const r = await suggestions(q);
      setSugg(r.slice(0, 10));
    }, 180);

    return () => {
      if (suggTimer.current) window.clearTimeout(suggTimer.current);
    };
  }, [query]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (blurTimer.current) window.clearTimeout(blurTimer.current);
      if (suggTimer.current) window.clearTimeout(suggTimer.current);
    };
  }, []);

  // arrow keys walk the suggestions and complete the input
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!sugg.length || !focused) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        e.key === "ArrowDown"
          ? (active + 1) % sugg.length
          : (active - 1 + sugg.length) % sugg.length;
      setActive(next);
      setQuery(sugg[next]);
    } else if (e.key === "Escape") {
      setFocused(false);
      (e.target as HTMLInputElement).blur();
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        const list = await getNotifications();
        setNotifs(list);
        setUnreadCount(list.filter((n) => !n.read).length);
      } catch {
        setNotifsErr(true);
      }
    };
    load();

    const handleUpdate = () => load();
    window.addEventListener("yt:notifs-updated", handleUpdate);
    return () => window.removeEventListener("yt:notifs-updated", handleUpdate);
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    // Initial refresh then every 15 mins
    refreshNotifications();
    const timer = setInterval(refreshNotifications, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [user]);

  const submit = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setFocused(false);
    setMobileSearch(false);
    onSearch(trimmed);
  };

  // real voice input via Web Speech API
  const startListening = () => {
    const SR =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!SR) {
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SR as any)();
    rec.lang = isAr ? "ar-EG" : "en-US";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => {
      const res = e.results[0][0].transcript;
      setQuery(res);
      setListening(false);
      submit(res);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const openBell = () => {
    setPopover(popover === "bell" ? null : "bell");
  };

  const showSuggestions = focused && sugg.length > 0 && !inWatch;

  return (
    <>
      <header className="fixed top-0 inset-x-0 h-14 z-50 bg-yt-bg flex items-center justify-between gap-2 px-2 sm:px-4 lg:ps-4 lg:pe-4">
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {inWatch ? (
            <button
              onClick={onBack}
              className="yt-icon-btn"
              aria-label={t("back")}
              data-tip={t("backAndMinimize")}
            >
              {isAr ? <ForwardIcon className="w-5 h-5" /> : <BackIcon className="w-5 h-5" />}
            </button>
          ) : (
            <button
              onClick={onToggleSidebar}
              className="yt-icon-btn hidden md:grid"
              aria-label={t("menu")}
              data-tip={t("menu")}
            >
              <MenuIcon className="w-5 h-5" />
            </button>
          )}
          <button
            onClick={onHome}
            className="flex items-center gap-1.5 px-1.5 h-10 rounded-lg hover:bg-yt-surface transition-colors"
            aria-label="youtubiy"
          >
            <LogoIcon className="h-5 w-7" />
            <span className="text-[20px] font-bold leading-none tracking-[-0.6px] text-yt-text">
              {t("brandName")}
            </span>
            <sup className="text-[9px] text-yt-sub font-sans font-medium -mt-2 hidden sm:inline">
              {t("countryCode")}
            </sup>
          </button>
        </div>

        {/* desktop search */}
        <div className="relative mx-2 hidden min-w-0 flex-1 items-center gap-2 sm:flex md:max-w-[732px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(query);
            }}
            className="flex min-w-0 flex-1 h-10 items-center relative"
          >
            <div className="flex flex-1 items-center h-full rounded-s-full border border-yt-border bg-yt-search ps-4 pe-1 focus-within:border-yt-blue">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => {
                  if (blurTimer.current) window.clearTimeout(blurTimer.current);
                  setFocused(true);
                }}
                onBlur={() => {
                  blurTimer.current = window.setTimeout(() => setFocused(false), 120);
                }}
                onKeyDown={onKeyDown}
                placeholder={t("searchPlaceholder")}
                className="flex-1 bg-transparent outline-none text-[16px] leading-6 placeholder:text-yt-dim"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="ms-2 text-yt-sub hover:text-yt-text"
                  aria-label={t("clearSearch")}
                  data-tip={t("clearSearch")}
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-full w-16 grid place-items-center rounded-e-full border border-s-0 border-yt-border bg-yt-btn hover:bg-yt-hover transition-colors"
              aria-label={t("searchTooltip")}
              data-tip={t("searchTooltip")}
            >
              <SearchIcon className="w-5 h-5" />
            </button>

            {showSuggestions && (
              <div className="dropdown-in absolute top-11 inset-x-0 z-50 bg-yt-raised rounded-xl border border-yt-border py-2 shadow-[0_4px_32px_rgba(0,0,0,0.5)] shadow-black/70">
                {sugg.map((s, i) => (
                  <button
                    key={i}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setQuery(s);
                      submit(s);
                    }}
                    className={`w-full flex items-center gap-4 px-4 py-2 text-start ${i === active ? "bg-yt-surface" : "hover:bg-yt-surface"}`}
                  >
                    <SearchIcon className="w-4 h-4 text-yt-sub shrink-0" />
                    <span className="text-sm truncate">{s}</span>
                  </button>
                ))}
              </div>
            )}
          </form>
          <button
            onClick={startListening}
            className="yt-icon-btn yt-icon-btn-filled hidden lg:grid"
            aria-label={t("voiceSearchTooltip")}
            data-tip={t("voiceSearchTooltip")}
          >
            <MicIcon className="w-5 h-5" />
          </button>
        </div>

        {/* end actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            onClick={() => setMobileSearch(true)}
            className="yt-icon-btn sm:hidden"
            aria-label={t("searchTooltip")}
            data-tip={t("searchTooltip")}
          >
            <SearchIcon className="w-5 h-5" />
          </button>

          <div className="relative">
            <button
              onClick={() => setPopover(popover === "create" ? null : "create")}
              className="hidden h-9 items-center gap-1.5 rounded-full bg-yt-surface px-2.5 text-sm font-medium transition-colors hover:bg-yt-hover sm:flex lg:ps-3 lg:pe-4"
            >
              <CreateIcon className="w-5 h-5" />
              <span className="hidden lg:inline">{t("create")}</span>
            </button>
            {popover === "create" && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setPopover(null)} />
                <div className="dropdown-in absolute end-0 top-12 z-50 w-56 rounded-xl bg-yt-raised border border-yt-border py-2 shadow-[0_4px_32px_rgba(0,0,0,0.5)] shadow-black/60">
                  {[
                    { icon: VideoIcon, label: t("uploadVideo") },
                    { icon: LiveIcon, label: t("goLive") },
                    { icon: PenIcon, label: t("createPost") },
                  ].map((it) => (
                    <button
                      key={it.label}
                      onClick={() => setPopover(null)}
                      className="w-full flex items-center gap-4 px-4 py-2.5 hover:bg-yt-surface text-sm text-start"
                    >
                      <it.icon className="w-5 h-5 shrink-0" /> {it.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="relative">
            <button
              onClick={openBell}
              className="yt-icon-btn relative"
              aria-label={t("notifications")}
              data-tip={t("notifications")}
            >
              <BellIcon className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 end-1 min-w-4 h-4 px-1 rounded-full bg-yt-red text-[10px] font-bold grid place-items-center">
                  {unreadCount > 9 ? "+9" : unreadCount}
                </span>
              )}
            </button>
            {popover === "bell" && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setPopover(null)} />
                <div className="dropdown-in absolute end-0 top-12 z-50 w-[340px] max-w-[90vw] rounded-xl bg-yt-raised border border-yt-border shadow-[0_4px_32px_rgba(0,0,0,0.5)] shadow-black/60 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-yt-border">
                    <span className="font-bold text-[15px]">{t("notifications")}</span>
                    <button className="yt-icon-btn yt-icon-btn-sm" aria-label="More">
                      <MoreIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="max-h-96 overflow-y-auto custom-scrollbar">
                    {notifs === null && (
                      <div className="py-10 grid place-items-center">
                        <SpinnerIcon className="w-6 h-6 animate-spin text-yt-sub" />
                      </div>
                    )}
                    {notifsErr && (
                      <p className="px-4 py-8 text-sm text-yt-sub text-center leading-relaxed">
                        {t("notifsError")}
                      </p>
                    )}
                    {notifs && notifs.length === 0 && (
                      <p className="px-4 py-12 text-sm text-yt-sub text-center leading-relaxed">
                        {t("noNewNotifications")}
                      </p>
                    )}
                    {notifs?.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          setPopover(null);
                          markNotificationAsRead(n.id);
                          onSearch("");
                          // Reconstruct PipedVideo from notification data
                          const video: PipedVideo = {
                            url: `/watch?v=${n.video_id}`,
                            title: n.title,
                            thumbnail: n.thumbnail,
                            uploaderName: n.channel_name,
                            uploaderUrl: `/channel/${n.channel_id}`,
                            duration: 0, // Not stored in notif
                          };
                          window.dispatchEvent(new CustomEvent("yt:open", { detail: video }));
                        }}
                        className={`w-full flex gap-3 px-4 py-3 hover:bg-yt-surface transition-colors text-start relative ${!n.read ? "bg-yt-blue/5" : ""}`}
                      >
                        <div className="shrink-0 pt-1">
                          {n.channel_avatar ? (
                            <img
                              src={n.channel_avatar}
                              alt=""
                              className="w-10 h-10 rounded-full"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-yt-surface grid place-items-center">
                              <BellIcon className="w-4 h-4 text-yt-sub" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] leading-snug line-clamp-2">
                            <span className="font-bold">{n.channel_name}</span>{" "}
                            {t("uploadedNewVideo")} {n.title}
                          </p>
                          <p className="text-[11px] text-yt-sub mt-1">
                            {new Date(n.created_at).toLocaleDateString(
                              lang === "ar" ? "ar-EG" : "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                hour: "numeric",
                                minute: "numeric",
                              },
                            )}
                          </p>
                        </div>
                        <img
                          src={n.thumbnail}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-[86px] h-[48px] rounded-md object-cover shrink-0"
                          loading="lazy"
                        />
                        {!n.read && (
                          <div className="absolute end-2 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-yt-blue" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* User Account / Settings Menu */}
          <div className="relative flex items-center gap-1.5">
            {!user && (
              <button
                onClick={() => signIn().catch(() => {})}
                className="hidden sm:flex h-9 items-center gap-1.5 ps-3 pe-4 rounded-full border border-yt-border text-yt-blue hover:bg-yt-blue/10 text-sm font-medium transition-colors"
                data-tip={t("signInWithGoogle")}
              >
                <SignInIcon className="w-4 h-4" />
                <span>{t("signIn")}</span>
              </button>
            )}

            <button
              onClick={() => setPopover(popover === "account" ? null : "account")}
              className="w-8 h-8 rounded-full ms-2 grid place-items-center text-sm font-medium bg-[#3ea6ff] text-[#0f0f0f] overflow-hidden"
              aria-label={t("account")}
              data-tip={t("account")}
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : user?.displayName ? (
                user.displayName.charAt(0).toUpperCase()
              ) : user ? (
                "U"
              ) : isAr ? (
                "أ"
              ) : (
                "G"
              )}
            </button>

            {popover === "account" && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setPopover(null)} />
                <div className="dropdown-in absolute end-0 top-12 z-50 w-72 rounded-xl bg-yt-raised border border-yt-border py-2 shadow-[0_4px_32px_rgba(0,0,0,0.5)] shadow-black/70 overflow-hidden text-yt-text">
                  <div className="flex items-center gap-3 px-4 py-3 border-b border-yt-border">
                    <div className="w-10 h-10 rounded-full grid place-items-center font-bold bg-yt-blue text-[#0f0f0f] shrink-0 overflow-hidden">
                      {user?.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || "User"}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : user?.displayName ? (
                        user.displayName.charAt(0).toUpperCase()
                      ) : user ? (
                        "U"
                      ) : isAr ? (
                        "أ"
                      ) : (
                        "G"
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm truncate">
                        {user ? user.displayName || "User" : t("guest")}
                      </p>
                      <p className="text-xs text-yt-sub truncate">
                        {user ? user.email : t("notSignedIn")}
                      </p>
                    </div>
                  </div>

                  {/* CloudIcon status banner */}
                  <div className="px-4 py-2 bg-yt-surface text-xs border-b border-yt-border flex items-center justify-between">
                    <div className="flex items-center gap-2 text-yt-sub">
                      <CloudIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{t("firebaseCloud")}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {user ? t("synced") : t("ready")}
                    </span>
                  </div>

                  {/* YouTube Data Sync / Import section */}
                  <div className="px-4 py-3 bg-red-500/10 border-b border-yt-border">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <SourceMarkIcon className="w-4 h-4 text-red-500 shrink-0" />
                        <span className="text-xs font-semibold">{t("youtubeChannels")}</span>
                      </div>
                      <span className="text-[11px] text-yt-sub">
                        {lastImportResult
                          ? `${lastImportResult.importedSubsCount} ${t("channelsImported")}`
                          : user
                            ? t("googleConnected")
                            : t("readyToImport")}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setPopover(null);
                        setShowImportModal(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-all"
                    >
                      <SourceMarkIcon className="w-3.5 h-3.5" />
                      <span>{t("importYouTubeSubs")}</span>
                    </button>
                  </div>

                  <div className="py-1">
                    {!user ? (
                      <button
                        onClick={() => {
                          setPopover(null);
                          signIn().catch(() => {});
                        }}
                        className="w-full flex items-center gap-3.5 px-4 py-2.5 hover:bg-yt-surface text-sm text-start font-medium text-yt-blue"
                      >
                        <SignInIcon className="w-5 h-5 shrink-0" />
                        <div className="min-w-0">
                          <p>{t("signInWithGoogle")}</p>
                          <p className="text-[11px] text-yt-sub">{t("signInGoogleBenefit")}</p>
                        </div>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setPopover(null);
                          signOut().catch(() => {});
                        }}
                        className="w-full flex items-center gap-3.5 px-4 py-2.5 hover:bg-yt-surface text-sm text-start font-medium text-red-400 hover:text-red-300"
                      >
                        <SignOutIcon className="w-5 h-5 shrink-0" />
                        <span>{t("signOut")}</span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setPopover(null);
                        syncYouTubeData().catch(() => {});
                      }}
                      className="w-full flex items-center gap-3.5 px-4 py-2.5 hover:bg-yt-surface text-sm text-start"
                    >
                      <RefreshIcon
                        className={`w-5 h-5 text-yt-sub shrink-0 ${importingYouTube ? "animate-spin text-yt-blue" : ""}`}
                      />
                      <span>{importingYouTube ? t("syncing") : t("syncYouTube")}</span>
                    </button>

                    <button
                      onClick={() => {
                        setPopover(null);
                        onOpenSettings?.();
                      }}
                      className="w-full flex items-center gap-3.5 px-4 py-2.5 hover:bg-yt-surface text-sm text-start"
                    >
                      <SettingsIcon className="w-5 h-5 text-yt-sub shrink-0" />
                      <span>{t("settings")}</span>
                    </button>

                    <button
                      onClick={() => {
                        setLang(isAr ? "en" : "ar");
                        setPopover(null);
                      }}
                      className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-yt-surface text-sm text-start"
                    >
                      <div className="flex items-center gap-3.5">
                        <GlobeIcon className="w-5 h-5 text-yt-sub shrink-0" />
                        <span>{t("language")}:</span>
                      </div>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-yt-surface border border-yt-border">
                        {isAr ? "العربية" : "English"}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* mobile search */}
      {mobileSearch && (
        <div className="fixed inset-0 z-[60] bg-yt-bg sm:hidden flex flex-col">
          <div className="flex items-start gap-2 px-2 h-14 shrink-0">
            <button
              onClick={() => setMobileSearch(false)}
              className="w-10 h-10 my-auto rounded-full hover:bg-yt-surface grid place-items-center"
              aria-label={t("back")}
            >
              {isAr ? <ForwardIcon className="w-5 h-5" /> : <BackIcon className="w-5 h-5" />}
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit(query);
              }}
              className="flex flex-1 h-10 my-auto"
            >
              <div className="flex flex-1 items-center h-full rounded-full bg-yt-raised px-4">
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={t("searchPlaceholder")}
                  className="flex-1 bg-transparent outline-none text-[15px] placeholder:text-yt-sub"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={t("clearSearch")}
                    data-tip={t("clearSearch")}
                  >
                    <CloseIcon className="w-5 h-5 text-yt-sub" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="w-14 grid place-items-center rounded-e-full bg-yt-raised"
                aria-label={t("searchTooltip")}
                data-tip={t("searchTooltip")}
              >
                <SearchIcon className="w-5 h-5" />
              </button>
            </form>
            <button
              onClick={startListening}
              className="w-10 h-10 my-auto rounded-full bg-yt-raised grid place-items-center"
              aria-label={t("voiceSearchTooltip")}
              data-tip={t("voiceSearchTooltip")}
            >
              <MicIcon className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            {sugg.map((s, i) => (
              <button
                key={i}
                onClick={() => {
                  setQuery(s);
                  submit(s);
                }}
                className="w-full flex items-center gap-4 px-5 py-2.5 hover:bg-yt-surface text-start"
              >
                <TrendUpIcon className="w-4 h-4 text-yt-sub" />
                <span className="text-sm">{s}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {listening && (
        <div className="fixed inset-0 z-[70] bg-yt-bg/98 flex flex-col items-center justify-center gap-6">
          <span className="relative">
            <span className="absolute inset-0 rounded-full bg-yt-red/30 animate-ping" />
            <span className="relative w-20 h-20 rounded-full bg-yt-red grid place-items-center">
              <MicIcon className="w-9 h-9 text-white" />
            </span>
          </span>
          <p className="font-bold text-lg">{t("listening")}</p>
          <p className="text-yt-sub text-sm">{t("speakNow")}</p>
          <button
            onClick={() => setListening(false)}
            className="mt-4 h-9 px-5 rounded-full bg-yt-surface hover:bg-yt-hover text-sm font-medium"
          >
            {t("cancel")}
          </button>
        </div>
      )}

      <YouTubeImportModal isOpen={showImportModal} onClose={() => setShowImportModal(false)} />
    </>
  );
}
