/**
 * Offline UI fixtures.
 *
 * This sandbox cannot reach YouTube's InnerTube API or i.ytimg.com, so with
 * real data the whole app renders as empty skeletons and none of the layout
 * can be reviewed. Setting `YT_UI_FIXTURE=1` makes the server functions return
 * this canned data instead, which is what makes screenshot-based visual QA
 * possible (see tools/screenshot.mjs).
 *
 * Never enabled in production: the flag is read from the environment and is
 * only ever set by the local screenshot workflow.
 */
import type {
  ChannelData,
  PipedComment,
  PipedVideo,
  PlaylistData,
  SearchChannel,
  SearchPlaylist,
  StreamData,
} from "./types";

export const USE_FIXTURE = process.env["YT_UI_FIXTURE"] === "1";

const FIXTURE_TITLES: [string, string, number, number, string][] = [
  ["I Built a House Underwater for 100 Days", "MrBeast", 48219374, 1123, "2 days ago"],
  ["Why Every City Is Running Out of Water", "Veritasium", 3871204, 1442, "5 days ago"],
  ["The Entire History of Rome in 22 Minutes", "OverSimplified", 12049881, 1327, "1 week ago"],
  ["Minecraft but the World Shrinks Every Minute", "Dream", 9217443, 2048, "3 days ago"],
  ["I Cooked Every Dish From 1800s France", "Bon Appetit", 1402887, 1891, "6 days ago"],
  ["Rust vs Go in 2026 - The Honest Comparison", "Fireship", 2240199, 612, "4 days ago"],
  ["Last to Leave the Circle Wins $500,000", "MrBeast", 71338402, 1402, "1 day ago"],
  ["What Living at the South Pole Is Actually Like", "Tom Scott", 5118320, 988, "2 weeks ago"],
  ["The Physics Problem That Broke Einstein", "Kurzgesagt", 8402117, 743, "1 week ago"],
  ["Driving the World's Most Dangerous Road", "Yes Theory", 3309445, 1611, "9 days ago"],
  ["Every Programming Language Explained in 1 Minute", "Fireship", 6822100, 70, "3 weeks ago"],
  ["I Spent 7 Days in the Sahara With No Map", "Yes Theory", 4119882, 1744, "5 days ago"],
  ["This knot can hold a car #shorts", "Tom Scott", 2884019, 41, "2 days ago"],
  ["60 seconds of perfect latte art", "Bon Appetit", 1902334, 58, "4 days ago"],
  ["The fastest way to peel garlic", "Bon Appetit", 904112, 27, "1 week ago"],
];

const FIXTURE_COLORS = [
  "1f3a5f",
  "5f1f3a",
  "3a5f1f",
  "5f4a1f",
  "1f5f58",
  "3b1f5f",
  "5f1f1f",
  "1f2f5f",
];

function fixtureThumb(i: number): string {
  const c = FIXTURE_COLORS[i % FIXTURE_COLORS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#${c}"/><circle cx="320" cy="180" r="54" fill="rgba(255,255,255,0.14)"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function fixtureAvatar(i: number): string {
  const c = FIXTURE_COLORS[(i + 3) % FIXTURE_COLORS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#${c}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function fixtureBanner(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="200"><defs><linearGradient id="b" x1="0" y1="0" x2="1280" y2="200" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1f3a5f"/><stop offset="1" stop-color="#3b1f5f"/></linearGradient></defs><rect width="1280" height="200" fill="url(#b)"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export function fixtureVideos(n: number): PipedVideo[] {
  const out: PipedVideo[] = [];
  for (let i = 0; i < n; i++) {
    const [title, uploader, views, duration, date] = FIXTURE_TITLES[i % FIXTURE_TITLES.length]!;
    out.push({
      url: `/watch?v=fixture${i}`,
      title:
        i >= FIXTURE_TITLES.length
          ? `${title} (part ${Math.floor(i / FIXTURE_TITLES.length) + 1})`
          : title,
      thumbnail: fixtureThumb(i),
      uploaderName: uploader,
      uploaderUrl: `/channel/UCfixture${i}`,
      uploaderAvatar: fixtureAvatar(i),
      uploaderVerified: i % 3 === 0,
      uploadedDate: date,
      uploaded: Date.now() - i * 86400000,
      duration,
      views,
      description: "Lorem ipsum dolor sit amet, consectetur adipiscing elit sed do eiusmod tempor.",
    });
  }
  return out;
}

/**
 * One page of search results.
 *
 * `searchPage` was the last server function without a fixture guard, so
 * under `YT_UI_FIXTURE=1` both /results and /subscriptions rendered zero
 * items -- and every audit of those two routes was quietly inspecting an
 * empty page. Search is also the only surface that mixes videos with
 * channel and playlist cards, so the fixture has to carry all three.
 */
export function fixtureSearchPage(
  query: string,
  continuation?: string | null,
): {
  items: PipedVideo[];
  continuation: string | null;
  channels: SearchChannel[];
  playlists: SearchPlaylist[];
} {
  // Page two onwards: videos only, as on the real thing.
  const page = continuation ? Number(continuation.replace(/\D/g, "")) || 1 : 0;
  const items = fixtureVideos(14).map((v, i) => ({
    ...v,
    url: `/watch?v=fixture${page * 14 + i}`,
  }));
  if (page > 0)
    return {
      items,
      continuation: page < 2 ? `cursor${page + 1}` : null,
      channels: [],
      playlists: [],
    };

  const channels: SearchChannel[] = [
    {
      id: "UCfixture1",
      name: query.trim() ? `${query.trim()} Official` : "Veritasium",
      avatar: fixtureAvatar(1),
      subscribers: 17_400_000,
      description: "Science videos about the most interesting things in the world.",
      verified: true,
    },
    {
      id: "UCfixture2",
      name: "Fireship",
      avatar: fixtureAvatar(4),
      subscribers: 3_120_000,
      description: "High-intensity code tutorials.",
      verified: true,
    },
  ];

  const playlists: SearchPlaylist[] = [
    {
      id: "PLfixture1",
      title: "Everything we know about the universe",
      thumbnail: fixtureThumb(2),
      videoCount: 42,
      uploaderName: "Veritasium",
      firstVideoId: "fixture0",
    },
  ];

  return { items, continuation: "cursor1", channels, playlists };
}

export function fixtureVideoDetails(): StreamData {
  const rel = fixtureVideos(14);
  return {
    title: "I Built a House Underwater for 100 Days",
    description:
      "I spent 100 days living in a sealed habitat 40 feet below the surface. Huge thanks to everyone who made this possible.\n\nChapters:\n00:00 Intro\n02:14 Building the habitat\n09:40 Day 1\n18:05 Things go wrong\n\nFollow us everywhere @example",
    uploadDate: "2026-11-08",
    relativeDate: "2 days ago",
    duration: 1123,
    category: "Entertainment",
    likes: 2104882,
    views: 48219374,
    uploader: "MrBeast",
    uploaderUrl: "/channel/UCfixture0",
    uploaderAvatar: fixtureAvatar(0),
    uploaderVerified: true,
    uploaderSubscriberCount: 342000000,
    videoStreams: [],
    relatedStreams: rel,
    commentCount: 184203,
    comments: Array.from({ length: 10 }, (_, i) => ({
      author: FIXTURE_TITLES[i % FIXTURE_TITLES.length]![1]!,
      thumbnail: fixtureAvatar(i + 2),
      commentText:
        i % 3 === 0
          ? "The amount of planning that went into this is insane. Respect."
          : i % 3 === 1
            ? "Nobody talks about how good the editing is on this channel. Genuinely cinema."
            : "I watched this twice and still cannot believe the part at 18:05.",
      commentedTime: `${i + 1} day${i ? "s" : ""} ago`,
      likeCount: 48211 - i * 3140,
      replyCount: i % 4 === 0 ? 212 : 0,
    })),
  };
}

/**
 * A synthetic 5x5 storyboard sheet of 320x180 tiles, each a unique flat colour
 * with a white border. Lets the capture path be exercised end to end offline:
 * the colour of the produced image identifies exactly which tile was cropped,
 * so the crop maths can be asserted rather than eyeballed.
 */
const FIXTURE_SHEET =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABkAAAAOECAIAAAB2L2r1AAA5Y0lEQVR4nOzYsYvPcRzH8ftLMNrkhhsZUAY2Z1EWw4lNlnMpNokMBouO1aCQblLKLVZyyqJu4r9g/A6fX1afZz1ePf6A9/Jenmt/zMzMzMzMzMzMJt7a/z7AzMzMzMzMzMzsXxOwzMzMzMzMzMxs6i0B6/iRdSBh/OSL21tAwvi/t749BxLG/3229QVIGP/3w6fzQIKABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0rApaZmZmZmZmZmdmEE7DMzMzMzMzMzGzqCVhmZmZmZmZmZjb1BCwzMzMzMzMzM5t6ApaZmZmZmZmZmU09AcvMzMzMzMzMzKbeErAON+8CCeMnn3rzDkgY//famV9Awvi/D3avAgnj/74++RRIELAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCgS8CCMAELugQs6BKwoEvAgi4BC8IELOgSsKBLwIIuAQu6BCwIE7CgS8CCLgELugQs6BKwIEzAgi4BC7oELOgSsKBLwIIwAQu6BCzoErCgS8CCLgELwgQs6BKwoEvAgi4BC7oELAgTsKBLwIIuAQu6BCzoErAgTMCCLgELugQs6BKwoEvAgjABC7oELOgSsKBLwIIuAQvCBCzoErCgS8CCLgELugQsCBOwoEvAgi4BC7oELOgSsCBMwIIuAQu6BCzoErCga0XAMjMzMzMzMzMzm3AClpmZmZmZmZmZTT0By8zMzMzMzMzMpp6AZWZmZmZmZmZmU0/AMjMzMzMzMzOzqSdgmZmZmZmZmZnZ1FsC1tdHn4GE8ZNPHD0NJIz/e+nObSBh/N/tg1dAwvi/u9d/AgkCFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnStCFhmZmZmZmZmZmYTTsAyMzMzMzMzM7OpJ2CZmZmZmZmZmdnUE7DMzMzMzMzMzGzqCVhmZmZmZmZmZjb1BCwzMzMzMzMzM5t6S8Da398EEsZP/n35IZAw/u+5tx+BhPF/b5zdABLG/33y4iaQIGBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJWNAlYEGXgAVdAhaECVjQJWBBl4AFXQIWdAlYECZgQZeABV0CFnQJWNAlYEGYgAVdAhZ0CVjQJWBBl4AFYQIWdAlY0CVgQZeABV0CFoQJWNAlYEGXgAVdAhZ0CVgQJmBBl4AFXQIWdAlY0CVgQZiABV0CFnQJWNAlYEGXgAVhAhZ0CVjQJWBBl4AFXQIWhAlY0CVgQZeABV0CFnQJWBAmYEGXgAVdAhZ0CVjQJWBBmIAFXQIWdAlY0CVgQZeABWECFnQJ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";

export const FIXTURE_STORYBOARD = {
  sheet: FIXTURE_SHEET,
  tileWidth: 320,
  tileHeight: 180,
  cols: 5,
  rows: 5,
  frameCount: 25,
  duration: 1123,
};

/** Mirrors videoFrame()'s geometry maths against the synthetic sheet. */
/** Video id that makes the fixture server report a storyboard it cannot reach. */
export const FIXTURE_POSTER_ID = "poster-fixture";

export function fixtureVideoFrame(time: number, videoId = "") {
  // Lets the harness exercise the "the server cannot see this moment" path,
  // which is now the common real-world outcome and the one that used to hand
  // the user a cover image pretending to be their frame.
  if (videoId === FIXTURE_POSTER_ID) {
    return {
      sheet: FIXTURE_STORYBOARD.sheet,
      x: 0,
      y: 0,
      width: 1280,
      height: 720,
      at: Math.max(0, Number.isFinite(time) ? time : 0),
      source: "poster" as const,
      note: "no storyboard available",
    };
  }
  const b = FIXTURE_STORYBOARD;
  const at = Math.max(0, Number.isFinite(time) ? time : 0);
  const frameIndex = Math.min(
    b.frameCount - 1,
    Math.max(0, Math.floor((at / b.duration) * b.frameCount)),
  );
  return {
    sheet: b.sheet,
    x: (frameIndex % b.cols) * b.tileWidth,
    y: Math.floor(frameIndex / b.cols) * b.tileHeight,
    width: b.tileWidth,
    height: b.tileHeight,
    at: (frameIndex / b.frameCount) * b.duration,
    source: "storyboard" as const,
  };
}

/**
 * Channel, playlist and comment fixtures.
 *
 * Without these the channel page renders a nameless header over "0+ videos"
 * and the playlist page renders an error, so neither could be reviewed at
 * all -- the same trap the shorts shelf fell into when no fixture video was
 * short enough to qualify.
 */
/*
  Search suggestions and continuation browsing both reach the network
  directly. Without a fixture they are invisible in fixture mode, so the
  suggestion panel and infinite scroll could never be seen or tested --
  the gap audits as "clean" because nothing renders to inspect.
*/
export function fixtureSuggestions(query: string): string[] {
  const q = query.trim();
  if (!q) return [];
  const tails = [
    "",
    " mix",
    " 2026",
    " playlist",
    " live",
    " for studying",
    " 1 hour",
    " explained",
  ];
  return tails.map((t) => `${q}${t}`).slice(0, 10);
}

export function fixtureBrowsePage(continuation: string): {
  items: PipedVideo[];
  continuation: string | null;
} {
  // Two further pages, then the end of the list.
  const page = continuation === "cursor1" ? 1 : 2;
  const items = fixtureVideos(12).map((v, i) => ({
    ...v,
    url: `/watch?v=fixture${page * 100 + i}`,
    title: `${v.title} (page ${page + 1})`,
  }));
  return { items, continuation: page === 1 ? "cursor2" : null };
}

export function fixtureChannel(input: string): ChannelData {
  const videos = fixtureVideos(12);
  const shorts = videos.filter((v) => v.duration > 0 && v.duration <= 60);
  return {
    id: input.startsWith("UC") ? input : "UCfixture0000000000000",
    name: "Veritasium",
    handle: "@veritasium",
    avatarUrl: fixtureAvatar(1),
    bannerUrl: fixtureBanner(),
    subscriberCount: 17400000,
    subscriberText: "17.4M subscribers",
    videoCount: 412,
    videoCountText: "412 videos",
    description:
      "An element of truth - videos about science, education, and anything else I find interesting.",
    verified: true,
    relatedStreams: videos,
    shorts,
    nextVideos: null,
    nextShorts: null,
  };
}

export function fixturePlaylist(id: string): PlaylistData {
  const videos = fixtureVideos(10);
  return {
    id,
    title: id === "WL" ? "Watch Later" : "Deep Dives - The Long List",
    thumbnail: videos[0]?.thumbnail ?? "",
    videoCount: videos.length,
    uploaderName: "Veritasium",
    description: "Saved for a quiet evening.",
    videos,
  };
}

const FIXTURE_COMMENTS: [string, string, string, number, number][] = [
  [
    "@marcusdev",
    "The underwater segment at 8:12 is the clearest explanation of pressure I have ever seen. Finally understood it.",
    "2 days ago",
    14203,
    48,
  ],
  [
    "@sara.builds",
    "Came for the thumbnail, stayed for the actual engineering. The welding detail was unexpected.",
    "1 day ago",
    8921,
    12,
  ],
  [
    "@okaythen_",
    "Nobody talks about how much work the editing is on these. The pacing is perfect throughout.",
    "3 days ago",
    5402,
    7,
  ],
  [
    "@quietmountain",
    "I watched this twice. The second time I noticed the lighting changes with the depth. Lovely touch.",
    "5 days ago",
    3310,
    3,
  ],
  [
    "@tomrivers",
    "Genuinely the best thing I have watched this month, and I watch far too much.",
    "6 days ago",
    1884,
    0,
  ],
  [
    "@nightshiftnina",
    "Please do a follow up on what happened to the structure after the storm.",
    "1 week ago",
    940,
    21,
  ],
];

export function fixtureComments(): {
  items: PipedComment[];
  totalCount: number;
  nextContinuation?: string;
} {
  const items: PipedComment[] = FIXTURE_COMMENTS.map(
    ([author, commentText, commentedTime, likeCount, replyCount], i) => ({
      author,
      thumbnail: fixtureAvatar(i + 2),
      commentText,
      commentedTime,
      likeCount,
      replyCount,
    }),
  );
  return { items, totalCount: 18402 };
}
