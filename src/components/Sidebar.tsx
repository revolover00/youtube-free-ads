import {
  HomeIcon,
  ShortsGlyph,
  SubscriptionsGlyph,
  YouAvatarIcon,
  HistoryIcon,
  PlaylistIcon,
  YourVideosIcon,
  WatchLaterIcon,
  ThumbUpIcon,
  TrendingIcon,
  MusicIcon,
  GamingIcon,
  NewsIcon,
  SportsIcon,
  SettingsIcon,
  ChevronDownIcon,
  CloseIcon,
  GlobeIcon,
  ShieldIcon,
  FlagIcon,
  HelpIcon,
} from "./yt-icons";
import { LogoIcon } from "./icons";
import type { Subscription, UserPlaylist } from "../lib/types";
import { useLanguage } from "../lib/i18n";

interface Props {
  expanded: boolean;
  pushable?: boolean;
  active: string;
  subs: Subscription[];
  customPlaylists?: UserPlaylist[];
  onNavigate: (label: string) => void;
  onHome: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSettings?: () => void;
}

function Item({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string; solid?: boolean }>;
  label: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button onClick={onClick} className="yt-guide-item" data-active={active ? "true" : "false"}>
      {/* The selected row draws its glyph filled, not just tinted. */}
      <Icon className="h-6 w-6 shrink-0" solid={active} />
      <span className="truncate">{label}</span>
    </button>
  );
}

function FullContent({
  active,
  subs,
  customPlaylists = [],
  onNavigate,
  onHome,
  onOpenSettings,
}: Pick<
  Props,
  "active" | "subs" | "onNavigate" | "onHome" | "onOpenSettings" | "customPlaylists"
>) {
  const { t, isAr } = useLanguage();

  const MAIN = [
    { icon: HomeIcon, label: t("home"), id: "home" },
    { icon: ShortsGlyph, label: t("shorts"), id: "shorts" },
    { icon: SubscriptionsGlyph, label: t("subscriptions"), id: "subs" },
  ];

  const YOU = [
    { icon: YouAvatarIcon, label: t("yourChannel"), id: "channel" },
    { icon: HistoryIcon, label: t("history"), id: "history" },
    { icon: PlaylistIcon, label: t("playlists"), id: "playlists" },
    { icon: YourVideosIcon, label: t("yourVideos"), id: "videos" },
    { icon: WatchLaterIcon, label: t("watchLater"), id: "watchlater" },
    { icon: ThumbUpIcon, label: t("likedVideos"), id: "liked" },
  ];

  const EXPLORE = [
    { icon: TrendingIcon, label: t("trending"), id: "trending" },
    { icon: MusicIcon, label: t("music"), id: "music" },
    { icon: GamingIcon, label: t("gaming"), id: "gaming" },
    { icon: NewsIcon, label: t("news"), id: "news" },
    { icon: SportsIcon, label: t("sports"), id: "sports" },
  ];

  return (
    <div className="px-3 pb-8 pt-3">
      <div className="py-2">
        {MAIN.map((m) => (
          <Item
            key={m.id}
            icon={m.icon}
            label={m.label}
            active={active === m.label || (m.id === "home" && active === "home")}
            onClick={() => {
              if (m.id === "home") onHome();
              else onNavigate(m.label);
            }}
          />
        ))}
      </div>

      <hr className="yt-divider" />

      <div className="py-1">
        <button className="flex items-center gap-1.5 px-3 h-12 text-[16px] font-medium text-yt-text">
          {t("you")}
          <ChevronDownIcon className="w-4 h-4" />
        </button>
        {YOU.map((y) => (
          <Item
            key={y.id}
            icon={y.icon}
            label={y.label}
            active={active === y.label}
            onClick={() => onNavigate(y.label)}
          />
        ))}
        {customPlaylists.slice(0, 5).map((p) => (
          <Item
            key={p.id}
            icon={PlaylistIcon}
            label={p.title}
            active={active === `playlist:${p.id}`}
            onClick={() => onNavigate(`playlist:${p.id}`)}
          />
        ))}
      </div>

      <hr className="yt-divider" />

      <div className="py-1">
        <h3 className="px-3 h-12 flex items-center text-[16px] font-medium text-yt-text">
          {t("subscriptions")}
        </h3>
        {subs.length === 0 && (
          <p className="px-3 py-2 text-[13px] text-yt-sub">{t("notifsEmpty")}</p>
        )}
        {subs.map((s) => (
          <button
            key={s.channel_id}
            onClick={() => onNavigate(`channel:${s.channel_id}`)}
            className="yt-guide-item"
          >
            {s.channel_avatar_url ? (
              <img
                src={s.channel_avatar_url}
                alt={s.channel_name}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover shrink-0 bg-yt-surface"
              />
            ) : (
              <span
                className="w-6 h-6 rounded-full grid place-items-center text-[11px] font-bold text-white shrink-0"
                style={{
                  background: `hsl(${
                    [...s.channel_name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
                  } 55% 42%)`,
                }}
              >
                {s.channel_name.charAt(0)}
              </span>
            )}
            <span className="truncate text-yt-text/90">{s.channel_name}</span>
          </button>
        ))}
      </div>

      <hr className="yt-divider" />

      <div className="py-1">
        <h3 className="px-3 h-12 flex items-center text-[16px] font-medium text-yt-text">
          {t("explore")}
        </h3>
        {EXPLORE.map((e) => (
          <Item
            key={e.id}
            icon={e.icon}
            label={e.label}
            active={active === e.label}
            onClick={() => onNavigate(e.label)}
          />
        ))}
      </div>

      <hr className="yt-divider" />

      <div className="py-1">
        <Item icon={SettingsIcon} label={t("settings")} onClick={onOpenSettings} />
        <Item
          icon={GlobeIcon}
          label={`${t("language")}: ${t("languageName")}`}
          onClick={onOpenSettings}
        />
        <Item
          icon={ShieldIcon}
          label={isAr ? "الحقوق والسياسات" : "Terms & Policies"}
          active={active === "policies"}
          onClick={() => onNavigate("policies")}
        />
        <Item icon={FlagIcon} label={t("report")} onClick={() => onNavigate(t("report"))} />
        <Item icon={HelpIcon} label={t("help")} onClick={() => onNavigate(t("help"))} />
      </div>

      <div className="px-6 pt-4 text-[13px] leading-[18px] text-yt-dim">
        <button
          onClick={() => onNavigate("policies")}
          className="mb-3 block text-start font-medium text-yt-dim hover:text-yt-sub"
        >
          {isAr ? "الحقوق والسياسات والأمان" : "Policies, Terms & Safety"}
        </button>
        <button
          onClick={() => onNavigate("policies")}
          className="block text-start text-yt-dim hover:text-yt-sub"
        >
          {t("terms")}
        </button>
        <p className="mt-1">{t("howWorks")}</p>
        <p className="mt-4">{t("copyright")}</p>
      </div>
    </div>
  );
}

export default function Sidebar({
  expanded,
  pushable = true,
  active,
  subs,
  customPlaylists = [],
  onNavigate,
  onHome,
  mobileOpen,
  onCloseMobile,
  onOpenSettings,
}: Props) {
  const { t, isAr } = useLanguage();

  return (
    <>
      {/* desktop mini */}
      {pushable && !expanded && (
        <nav className="hidden md:flex fixed top-14 bottom-0 start-0 w-[72px] z-30 bg-yt-bg flex-col items-center pt-1 gap-0">
          <button
            onClick={onHome}
            className="yt-mini-item"
            data-active={active === "home" || active === t("home") ? "true" : "false"}
          >
            <HomeIcon className="h-6 w-6" solid={active === "home" || active === t("home")} />
            <span className="w-full truncate px-0.5 text-center">{t("home")}</span>
          </button>
          <button
            onClick={() => onNavigate(t("shorts"))}
            className="yt-mini-item"
            data-active={active === t("shorts") ? "true" : "false"}
          >
            <ShortsGlyph className="h-6 w-6" solid={active === t("shorts")} />
            <span className="w-full truncate px-0.5 text-center">{t("shorts")}</span>
          </button>
          <button
            onClick={() => onNavigate(t("subscriptions"))}
            className="yt-mini-item"
            data-active={active === t("subscriptions") ? "true" : "false"}
          >
            <SubscriptionsGlyph className="h-6 w-6" solid={active === t("subscriptions")} />
            <span className="w-full truncate px-0.5 text-center">{t("subscriptions")}</span>
          </button>
          <button
            onClick={() => onNavigate(t("yourChannel"))}
            className="yt-mini-item"
            data-active={active === t("yourChannel") ? "true" : "false"}
          >
            <YouAvatarIcon className="h-6 w-6" solid={active === t("yourChannel")} />
            <span className="w-full truncate px-0.5 text-center">{t("you")}</span>
          </button>
        </nav>
      )}

      {/* desktop full */}
      {pushable && expanded && (
        <nav className="hidden md:block fixed top-14 bottom-0 start-0 w-60 z-30 bg-yt-bg overflow-y-auto overflow-x-hidden">
          <FullContent
            active={active}
            subs={subs}
            customPlaylists={customPlaylists}
            onNavigate={onNavigate}
            onHome={onHome}
            onOpenSettings={onOpenSettings}
          />
        </nav>
      )}

      {/* drawer (mobile + watch overlay) */}
      <div
        className={`fixed inset-0 z-[55] transition-opacity duration-200 ${
          mobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="absolute inset-0 bg-black/60" onClick={onCloseMobile} />
        <aside
          className={`absolute top-0 bottom-0 start-0 w-[280px] max-w-[85vw] bg-yt-bg overflow-y-auto transition-transform duration-250 ease-out border-e border-yt-border ${
            mobileOpen ? "translate-x-0" : isAr ? "translate-x-full" : "-translate-x-full"
          }`}
        >
          <div className="h-14 flex items-center gap-2 px-4 sticky top-0 bg-yt-bg z-10 border-b border-yt-border">
            <button
              onClick={onCloseMobile}
              className="w-10 h-10 -ms-2 rounded-full hover:bg-yt-surface grid place-items-center"
              aria-label={t("cancel")}
            >
              <CloseIcon className="w-5 h-5" />
            </button>
            <LogoIcon className="h-5 w-7" />
            <span className="font-bold text-lg">{t("brandName")}</span>
          </div>
          <FullContent
            active={active}
            subs={subs}
            customPlaylists={customPlaylists}
            onNavigate={(l) => {
              onNavigate(l);
              onCloseMobile();
            }}
            onHome={() => {
              onHome();
              onCloseMobile();
            }}
            onOpenSettings={() => {
              onOpenSettings?.();
              onCloseMobile();
            }}
          />
        </aside>
      </div>
    </>
  );
}
