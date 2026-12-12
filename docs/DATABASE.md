# Database reference — youtubiy

Everything this app persists, where it lives, what shape it has, and what
enforces that shape. Written to be handed to someone (or something) that
has never seen the repo.

Every claim below is traceable to a file and line. Where the code and the
security rules disagree, that is called out in §8 rather than smoothed over.

To hand the database to another assistant, use **`docs/DB_AGENT_PROMPT.md`** —
a self-contained prompt that embeds the schema, the traps and the
verification steps, so the reader needs neither this file nor the repo.

---

## 1. What the database actually is

**Google Cloud Firestore.** Not Supabase, not Postgres, not SQL. There is no
server-side database in this repo: no ORM, no migrations directory, no
connection string. The browser talks to Firestore directly through the
`firebase` npm package.

| | |
| --- | --- |
| Product | Cloud Firestore (native mode), document store |
| Firebase project | `gen-lang-client-0814697034` |
| **Database ID** | **`ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e`** |
| Client SDK | `firebase` ^12.19.0 (`firebase/firestore`, `firebase/auth`) |
| Client init | `src/lib/firebase.ts:13-26` |
| Rules (deployed copy) | `firestore.rules` |
| Entity docs | `firebase-blueprint.json` |

### 1.1 Two traps before you touch anything

**Trap 1 — this is a *named* database, not `(default)`.**

```ts
export const db = getFirestore(app, "ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e");
```

Almost every Firestore tutorial, CLI default, console link and AI-generated
snippet assumes the `(default)` database. Anything that connects to
`(default)` in this project will find an **empty, unrelated database** and
report "no data" rather than an error. When using the Firebase CLI you must
pass `--database <id>`; in the console you must switch databases explicitly.

**Trap 2 — `firebase-applet-config.json` points at a different project.**

| File | projectId | appId |
| --- | --- | --- |
| `src/lib/firebase.ts` (**live, used by the app**) | `gen-lang-client-0814697034` | `1:998894461308:web:e19d6cb430ec54480804f9` |
| `firebase-applet-config.json` (**stale, used by nothing**) | `temporal-hearth-w0bnn` | `1:485239112741:web:78a9736fc5a0435d85abcc` |

Both name the same `firestoreDatabaseId`, which makes the stale file look
plausible. Nothing in `src/` imports it — verified by grep. Treat
`src/lib/firebase.ts` as the only source of truth for identity.

**Trap 3 — there are two rules files.** `firestore.rules` is complete.
`DRAFT_firestore.rules` is an older revision that is **missing the
`notifications`, `playlists` and `prefs` blocks entirely**. Because the
ruleset denies by default, deploying the draft silently breaks notifications,
playlists and the dismissed-videos preference — and three of those four code
paths swallow their errors (§7), so the app would look fine while saving
nothing. Delete the draft or never deploy it.

### 1.2 About the API key in the source

`firebaseConfig.apiKey` is committed in plain text at
`src/lib/firebase.ts:14`. This is normal and expected for Firebase web apps:
the key identifies the project, it does not authorise anything. **All access
control comes from `firestore.rules` (§6).** Rotating the key protects
nothing; a hole in the rules exposes everything. Review rules, not the key.

---

## 2. Authentication

| | |
| --- | --- |
| Provider | Google only (`GoogleAuthProvider`) |
| Primary flow | Google Identity Services token → `signInWithCredential` (`firebase.ts:132-157`) |
| Fallback flow | `signInWithPopup` (`firebase.ts:160-180`) |
| Extra scope | `https://www.googleapis.com/auth/youtube.readonly` |
| OAuth client id | `880349982881-8naia73nime31f07q99j6e2m55gimlac.apps.googleusercontent.com` |
| Env var | `VITE_GOOGLE_CLIENT_ID` (see `.env.example`) |

The Google access token is held **in memory only** and deliberately never
written to `localStorage` (`firebase.ts:31-47`). It is used for YouTube
Takeout-style subscription import, not for Firestore.

`getUserId()` (`store.ts:191`) returns `auth.currentUser.uid` when signed in,
otherwise a locally generated id stored under `yt.uid`. **The anonymous id is
never used as a Firestore path** — signed-out users write to `localStorage`
only. Every Firestore path below is rooted at a real Firebase Auth `uid`.

---

## 3. The document tree

```
users/{uid}                                  ← profile
├── subscriptions/{channelId}                ← one doc per channel
├── history/{videoId}                        ← one doc per video
├── liked/{videoId}                          ← one doc per video
├── watchLater/{videoId}                     ← one doc per video
├── playlists/{playlistId}                   ← user-made playlists
├── notifications/{notifId}                  ← notifId = "notif_<videoId>"
└── prefs/{prefId}                           ← only "dismissed" exists today
```

Document ids are meaningful everywhere: the YouTube video id or channel id
*is* the document id, so writes are naturally idempotent and no uniqueness
check is needed.

**Document id constraint** (`isValidId`, applied to every path segment):
a string of 1-128 characters matching `^[a-zA-Z0-9_\-\.]+$`. YouTube video
ids (11 chars, `A-Za-z0-9_-`) and channel ids (`UC…`) both satisfy it.

---

## 4. Collections, field by field

Types are Firestore types. **Max** is the ceiling the security rules enforce —
a write that exceeds it is rejected with `permission-denied`, not truncated.
Fields marked *unvalidated* are written by the app but not mentioned in the
rules, so they are accepted without constraint.

### 4.1 `users/{uid}`

Written by `syncUserProfile()` — `store.ts:329`, `setDoc(..., {merge: true})`.

| Field | Type | Required | Max | Notes |
| --- | --- | --- | --- | --- |
| `userId` | string | yes | 128 | must equal `{uid}` |
| `email` | string | yes | 256 | code truncates to 200; falls back to `anonymous@youtube.local` |
| `displayName` | string | no | 128 | code truncates to 120; falls back to `"User"` |
| `photoURL` | string | no | 2048 | code truncates to 1000 |
| `createdAt` | string | yes | 64 | ISO 8601 |
| `updatedAt` | string | yes | 64 | ISO 8601 |

Timestamps are **ISO strings, not Firestore `Timestamp`**. This holds for
every collection. Do not "improve" this to `serverTimestamp()` without
updating the rules, which assert `is string`.

`allow list` is `false` on `/users` — the user collection cannot be
enumerated, even by a signed-in user. Only `get` on your own document.

### 4.2 `users/{uid}/subscriptions/{channelId}`

Written by `subscribe()` (`store.ts:440`) and `batchSaveSubscriptions()`
(`store.ts:405`, a `writeBatch` — Firestore caps batches at **500
operations**, and the code does not chunk, so an import of more than 500
channels fails as a unit).

| Field | Type | Required | Max | Notes |
| --- | --- | --- | --- | --- |
| `channelId` | string | yes | 128 | must equal `{channelId}` |
| `channelTitle` | string | yes | 256 | from `Subscription.channel_name` |
| `avatar` | string | no | 2048 | `""` when unknown |
| `subscriberCount` | **string** | no | 64 | display string, e.g. `"1.2M"` — see §8.1 |
| `addedAt` | string | yes | 64 | ISO 8601 |

### 4.3 `users/{uid}/history/{videoId}`

Written by `addHistory()` (`store.ts:558`) and patched by
`savePlaybackProgress()` (`store.ts:272`, `updateDoc`).

| Field | Type | Required | Max | Notes |
| --- | --- | --- | --- | --- |
| `videoId` | string | yes | 128 | must equal `{videoId}` |
| `title` | string | yes | 512 | falls back to `"Video"` |
| `channelTitle` | string | no | 256 | |
| `thumbnail` | string | no | 2048 | |
| `duration` | number | no | — | seconds |
| `progress` | number | no | — | seconds watched |
| `watchedAt` | string | yes | 64 | ISO 8601 |
| `channelId` | string | no | — | *unvalidated* |
| `category` | string | no | — | *unvalidated* |
| `updatedAt` | string | no | — | *unvalidated*, written only by progress updates |

`savePlaybackProgress()` uses `updateDoc`, which fails if the document does
not exist yet. That failure is swallowed on purpose (`store.ts:292-294`):
`addHistory()` is expected to have created the row first.

### 4.4 `users/{uid}/liked/{videoId}` and `users/{uid}/watchLater/{videoId}`

Identical shape and identical rules. Written by `syncLikedToCloud()`
(`store.ts:631`) and `syncWatchLaterToCloud()` (`store.ts:606`); both delete
the document when the flag is turned off rather than storing `false`.

| Field | Type | Required | Max | Notes |
| --- | --- | --- | --- | --- |
| `videoId` | string | yes | 128 | must equal `{videoId}` |
| `title` | string | yes | 512 | falls back to `"Video"` |
| `channelTitle` | string | no | 256 | from `VideoMeta.uploaderName` |
| `thumbnail` | string | no | 2048 | |
| `duration` | number | no | — | seconds |
| `addedAt` | string | yes | 64 | ISO 8601 |

Presence of the document *is* the boolean. There is no `liked: false` state.

### 4.5 `users/{uid}/playlists/{playlistId}`

Written by `createCustomPlaylist()` (`store.ts:696`), `addToPlaylist()`
(`store.ts:752`), `removeFromPlaylist()` (`store.ts:788`).
Id format: `"pl_" + base36 random + base16 timestamp`.

| Field | Type | Required | Max | Notes |
| --- | --- | --- | --- | --- |
| `title` | string | yes | 256 | |
| `description` | string | no | 1024 | defaults to `""`, never `undefined` |
| `videoIds` | list&lt;string&gt; | yes | — | **ordered**; order is the playlist order |
| `thumbnail` | string | no | 2048 | written by add/remove, not by create |
| `createdAt` | string | yes | 64 | ISO 8601 |
| `updatedAt` | string | yes | 64 | ISO 8601, used for `orderBy` |

`videoIds` is an array inside one document, so a playlist is capped by
Firestore's **1 MiB document limit** — roughly 80k video ids in theory, far
below any realistic playlist. No sub-collection needed.

### 4.6 `users/{uid}/notifications/{notifId}`

Written by `addNotification()` (`store.ts:126`), read by `getNotifications()`
with `orderBy("created_at", "desc")`. Id is `notif_<video_id>`, so a video
can only ever produce one notification. Local cache is capped at 50; the
**remote collection is not capped and grows without bound**.

| Field | Type | Required | Max | Notes |
| --- | --- | --- | --- | --- |
| `video_id` | string | yes | 128 | snake_case here, unlike every other collection |
| `title` | string | yes | 512 | |
| `thumbnail` | string | **yes** | 2048 | required by the rules — an empty string is fine, a missing key is rejected |
| `channel_id` | string | yes | 128 | |
| `channel_name` | string | yes | 256 | |
| `created_at` | string | yes | 64 | ISO 8601 |
| `read` | bool | yes | — | |
| `channel_avatar` | string | no | — | *unvalidated* |

### 4.7 `users/{uid}/prefs/{prefId}`

One document exists: `prefs/dismissed`. Written by `syncDismissedToCloud()`
(`store.ts:907`) with `{merge: true}`.

| Field | Type | Required | Max | Notes |
| --- | --- | --- | --- | --- |
| `videoIds` | list&lt;string&gt; | no | — | videos the user dismissed from the feed |
| `channelIds` | list&lt;string&gt; | no | — | channels the user asked not to see |

The rules accept any other field here, so `prefs` is the natural home for new
user settings — but see §9 before adding one.

---

## 5. The local mirror

Every collection has a `localStorage` counterpart. The app is **local-first**:
it reads and writes `localStorage` synchronously, then pushes to Firestore as
a side effect. Signed-out users get a fully working app backed only by
`localStorage`.

| localStorage key | Firestore counterpart | Synced? |
| --- | --- | --- |
| `yt.subs` | `subscriptions` | yes |
| `yt.history` | `history` | yes |
| `yt.liked` | `liked` | yes |
| **`yt.later`** | `watchLater` | yes — note the key is `yt.later`, not `yt.watchLater` |
| `yt.playlists` | `playlists` | yes |
| `yt.notifs` | `notifications` | yes, capped at 50 locally |
| `yt.dismissed` | `prefs/dismissed` | yes |
| `yt.progress` | `history.progress` | yes |
| `yt.meta` | — | **local only**, a `VideoMeta` cache keyed by video id |
| `yt.bgPlay` | — | local only, defaults to `true` |
| `yt.uid` | — | local only, anonymous id for signed-out users |
| `yt:theme` | — | local only, `device \| light \| dark` |
| `yt_lang` | — | local only, `en \| ar` (underscore, not colon — easy to get wrong) |
| `yt:reach` | — | local only, embed-reachability cache |

### 5.1 Nothing in `localStorage` can be trusted

`read<T>()` (`store.ts:172`) is `JSON.parse(raw) as T`. The cast is a promise
nothing enforces: a record written by an older build, a partial import, or a
hand-edited value arrives with whatever shape it likes while TypeScript
insists it is a `Subscription`. One such record — a subscription missing
`channel_name` — once blanked every page in the app, because the guide is
shared chrome and the render threw.

`normalizeSubs()` (`store.ts:162`) now sanitises subscriptions at that
boundary. **Any new collection read from `localStorage` needs the same
treatment.** Normalise at the trust boundary; do not rely on the cast.

---

## 6. Security rules

`firestore.rules`, `rules_version = '2'`. The shape is uniform:

```
allow get    : owner only
allow list   : owner only (and never on /users itself)
allow create : owner only AND the payload validates
allow update : owner only AND the payload validates
allow delete : owner only
```

`isOwner(userId)` is `request.auth != null && request.auth.uid == userId`.
Every path is nested under `users/{userId}`, so **a user can only ever reach
their own data**, and the user collection cannot be listed at all.

Two things worth knowing about how this file behaves:

- The `match /{document=**} { allow read, write: if false; }` block at the
  top is labelled a "global safety net". Firestore rules are **OR'd, not
  ordered** — a later `allow` grants access regardless of an earlier deny. It
  is harmless, but it does nothing. The real default-deny is Firestore's own:
  anything no rule matches is refused.
- Validators check the fields they name and ignore the rest. Extra fields are
  accepted silently (§4 marks them *unvalidated*). They do **not** act as a
  whitelist.

On `update`, `request.resource.data` is the **merged** document, not the
patch. A partial `updateDoc` therefore still has to satisfy the whole
validator — which is why `savePlaybackProgress()` can send just
`{progress, updatedAt}` and still pass: the stored `videoId`, `title` and
`watchedAt` are part of the merged view.

### 6.1 Indexes

None required. The only ordered queries are single-field
(`notifications.created_at desc`, `playlists.updatedAt desc`), which
Firestore indexes automatically. There is no `firestore.indexes.json` and
none is needed unless a `where` + `orderBy` on different fields is added.

---

## 7. Sync model, and where it leaks

Read path, used by `getSubscriptions`, `getNotifications`,
`getCustomPlaylists`:

```
signed out            → return localStorage
signed in, remote > 0 → overwrite localStorage with remote, return remote
signed in, remote = 0 → return localStorage  ← see below
error                 → return localStorage
```

**Deletions do not propagate.** Because an empty remote collection is treated
as "no data yet" rather than "the user deleted everything", clearing a
collection on device B leaves device A's stale copy intact. Worse, for
subscriptions `getSubscriptions()` (`store.ts:392-397`) then *re-uploads* the
local list, restoring on the server exactly what was just deleted. Fixing
this needs a tombstone or a per-collection "synced at least once" marker; it
is a design gap, not a typo.

History merges properly instead of overwriting (`store.ts:511-551`), keeping
the higher `progress` and the newer `watched_at`.

**Error handling is inconsistent, and the inconsistency is load-bearing:**

| Behaviour | Functions |
| --- | --- |
| **Throws** a JSON blob via `handleFirestoreError` (13 call sites) | `syncUserProfile`, `subscribe`, `unsubscribe`, `addHistory`, `clearHistory`, `syncWatchLaterToCloud`, `syncLikedToCloud`, `createCustomPlaylist`, `deleteCustomPlaylist`, `addToPlaylist`, `removeFromPlaylist`, `syncDismissedToCloud` |
| **Swallows** (`console.warn` or silent) | `getNotifications`, `markNotificationAsRead`, `addNotification`, `batchSaveSubscriptions`, `getSubscriptions`, `getHistory`, `getCustomPlaylists`, `fetchUserWatchLater`, `fetchUserLiked`, `fetchDismissed`, `savePlaybackProgress` |

So a rules rejection while **importing** subscriptions is invisible, but the
same rejection while clicking **Subscribe** throws a stringified
`FirestoreErrorInfo` containing the user's uid and email. If you tighten the
rules, test the throwing paths first — they are the ones that surface.

---

## 8. Known mismatches between code and rules

### 8.1 `subscriberCount` — type contradiction *(fixed in this commit)*

- `Subscription.subscriber_count` is typed `number | string` (`types.ts:102`).
- `StoredDoc.subscriberCount` is typed `number | string` (`store.ts:44`).
- The rules require `data.subscriberCount is string` (`firestore.rules:40`).
- `firebase-blueprint.json` declares it a string.

Two of four say a number is legal; the one that is actually enforced says it
is not. A numeric count reaching `subscribe()` is rejected with
`permission-denied`, and because `subscribe()` is a **throwing** path (§7)
that surfaces as a crash rather than a quiet failure. The same value in
`batchSaveSubscriptions()` fails silently.

The schema's intent is a display string (`"1.2M"`), so the client now coerces
at both write sites and truncates to the 64-character ceiling.

### 8.2 Lengths are enforced but not respected

`syncUserProfile()` truncates email, displayName and photoURL before writing.
**No other write truncates anything.** A video title longer than 512
characters, or a thumbnail URL longer than 2048, is rejected by the rules
rather than trimmed. YouTube titles max out around 100 characters so this is
latent, not live — but a title from any other source could trip it.

### 8.3 `thumbnail` is required on notifications only

Every other collection treats `thumbnail` as optional. `isValidNotification`
requires it (`firestore.rules:78`). A caller that omits the key — rather than
passing `""` — gets a rejection that `addNotification` then swallows.

---

## 9. Changing the schema safely

A schema change here is **four edits, not one**. Missing any of them produces
a silent failure, because most write paths swallow errors.

1. **`src/lib/types.ts`** — the domain type (`Subscription`, `UserPlaylist`, …).
2. **`src/lib/store.ts`** — the `StoredDoc` interface (`store.ts:27`), plus
   the read mapping *and* the write payload. `StoredDoc` exists so that a
   misspelled field is a compile error instead of a silent `undefined`.
3. **`firestore.rules`** — the validator. A new required field breaks **every
   existing document** on update, since the merged document must validate.
   Add new fields as optional: `(!('x' in data) || data.x is string)`.
4. **`firebase-blueprint.json`** — the entity docs, so the next reader is not
   misled.

Then deploy the rules: `firebase deploy --only firestore:rules --database ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e`.

Rules and code deploy independently. Ship the **permissive** side first: if
rules land before the code that satisfies them, writes break; if code lands
before rules, writes break. Add the optional field to the rules, deploy, then
ship the code that writes it.

Firestore never fails a write for having *no* schema — it fails it for
violating the rules. The rules file is the only schema this database has.

---

## 10. What is not in the database

Videos, channels, search results, comments, trending, storyboards and
thumbnails are **not stored**. They are fetched per request from YouTube's
InnerTube API in `src/lib/youtube.server.ts` and cached only in TanStack
Query's in-memory cache. Nothing in Firestore describes a video beyond the
denormalised `title`/`thumbnail`/`duration`/`channelTitle` copied onto
history, liked, watchLater and notification rows so those lists can render
without a network round-trip.

There is no server-side cache, no CDN-level persistence and no analytics
table. When `YT_UI_FIXTURE=1` is set, `src/lib/fixtures.ts` replaces the
network layer entirely — it does not touch Firestore.
