# Handoff prompt — for an AI that will change the database

Copy everything below the line into the other assistant. It is self-contained:
it does not assume access to this repo or to `docs/DATABASE.md`.

Fill in the `## TASK` section. Ready-made task statements for the known
outstanding issues are in the appendix at the end — keep the ones you want,
delete the rest.

---

You are making a change to the database of a YouTube-style web app called
**youtubiy**. Read all of the context below before you touch anything. The
constraints in §3 and the verification rules in §6 are not advice — ignoring
them produces changes that look successful and silently lose user data.

## 1. What the database is

**Google Cloud Firestore**, in native mode, reached directly from the browser
with the `firebase` JS SDK. There is no server-side database, no ORM, no
migration directory and no SQL anywhere in this product. If you are planning
a `CREATE TABLE`, you are in the wrong system.

| | |
| --- | --- |
| Firebase project | `gen-lang-client-0814697034` |
| **Database ID** | **`ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e`** |
| Auth | Google sign-in only, via Firebase Auth |
| Client init | `src/lib/firebase.ts` |
| Rules | `firestore.rules` at the repo root |
| All DB access code | `src/lib/store.ts` |

### Read this twice: the database is not `(default)`

```ts
getFirestore(app, "ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e")
```

Every default in the Firebase CLI, the console and in most training data
assumes the `(default)` database. **A connection to `(default)` in this
project succeeds and returns an empty database.** You will see zero
documents and conclude the collection is empty, when in reality you are
looking at the wrong database. Always pass the database id explicitly:

```
firebase firestore:... --database ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e
firebase deploy --only firestore:rules --database ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e
```

Two decoys exist in the repo. Do not use either:

- `firebase-applet-config.json` names a **different Firebase project**
  (`temporal-hearth-w0bnn`) while sharing the same database id, so it looks
  right. Nothing imports it.
- `DRAFT_firestore.rules` is an **older, incomplete** ruleset missing the
  `notifications`, `playlists` and `prefs` blocks. Deploying it denies those
  three paths. `firestore.rules` is the real one.

## 2. The schema

Everything is nested under the signed-in user. There are no root collections
other than `users`, and no cross-user reads anywhere.

```
users/{uid}
├── subscriptions/{channelId}
├── history/{videoId}
├── liked/{videoId}
├── watchLater/{videoId}
├── playlists/{playlistId}        id = "pl_" + base36 + base16
├── notifications/{notifId}       id = "notif_" + videoId
└── prefs/{prefId}                only "dismissed" exists
```

Document ids carry meaning: the YouTube video id or channel id **is** the
document id. Writes are therefore idempotent, and there is no separate
uniqueness check anywhere. Every id must match `^[a-zA-Z0-9_\-\.]+$` and be
1-128 characters — enforced by the rules.

**All timestamps are ISO 8601 strings, not Firestore `Timestamp` objects.**
The rules assert `is string` on every one of them. Converting a field to
`serverTimestamp()` or `Timestamp` will be rejected with `permission-denied`.

`users/{uid}` — required: `userId` (= uid, ≤128), `email` (≤256),
`createdAt` (≤64), `updatedAt` (≤64). Optional: `displayName` (≤128),
`photoURL` (≤2048).

`subscriptions/{channelId}` — required: `channelId` (= doc id, ≤128),
`channelTitle` (≤256), `addedAt` (≤64). Optional: `avatar` (≤2048),
`subscriberCount` (**string**, ≤64 — a display string like `"1.2M"`, never a
number).

`history/{videoId}` — required: `videoId` (= doc id, ≤128), `title` (≤512),
`watchedAt` (≤64). Optional: `channelTitle` (≤256), `thumbnail` (≤2048),
`duration` (number), `progress` (number, seconds). Also written but **not
validated by the rules**: `channelId`, `category`, `updatedAt`.

`liked/{videoId}` and `watchLater/{videoId}` — identical to each other.
Required: `videoId` (= doc id, ≤128), `title` (≤512), `addedAt` (≤64).
Optional: `channelTitle` (≤256), `thumbnail` (≤2048), `duration` (number).
**The presence of the document is the boolean.** Un-liking deletes the
document; there is no `liked: false`.

`playlists/{playlistId}` — required: `title` (≤256), `videoIds`
(list of strings, **order is the playlist order**), `createdAt` (≤64),
`updatedAt` (≤64). Optional: `description` (≤1024), `thumbnail` (≤2048).

`notifications/{notifId}` — required: `video_id` (≤128), `title` (≤512),
`thumbnail` (≤2048 — **required here, optional everywhere else**),
`channel_id` (≤128), `channel_name` (≤256), `created_at` (≤64), `read`
(bool). Optional, unvalidated: `channel_avatar`. Note this collection uses
`snake_case` while every other collection uses `camelCase`. That is
inconsistent, and it is also shipped — do not "fix" it without migrating
existing documents.

`prefs/dismissed` — optional: `videoIds` (list), `channelIds` (list). The
rules accept any additional field here, so this is the natural home for a new
user setting.

The size limits above are enforced by the security rules. A write that
exceeds one is **rejected**, not truncated.

## 3. Hard constraints

1. **Never widen access.** Every rule is owner-only: `request.auth.uid ==
   userId`. `allow list` on `/users` is `false` so the user collection cannot
   be enumerated. Keep both properties.
2. **Never add a required field to an existing collection.** On `update`,
   Firestore evaluates `request.resource.data` as the **merged** document, so
   a new required field invalidates every document already stored and breaks
   all future updates to them. Add new fields as optional:
   `(!('x' in data) || data.x is string)`.
3. **Deploy the permissive side first.** Rules and app code ship
   independently. Rules before code → writes rejected. Code before rules →
   writes rejected. So: add the field as *optional* to the rules, deploy,
   then ship the code that writes it, then tighten if needed.
4. **A schema change is four edits, not one.** Changing only one of these
   produces a silent failure:
   - `src/lib/types.ts` — the domain type
   - `src/lib/store.ts` — the `StoredDoc` interface **and** the read mapping
     **and** the write payload
   - `firestore.rules` — the validator
   - `firebase-blueprint.json` — the entity documentation
5. **Batch limit.** `batchSaveSubscriptions()` uses one `writeBatch` with no
   chunking; Firestore caps a batch at **500 operations**. An import of more
   than 500 channels fails as a unit. If you touch that path, chunk it.
6. **Document limit.** A playlist's `videoIds` is an array inside a single
   document, bounded by Firestore's 1 MiB document limit.
7. **Data read from `localStorage` has no guaranteed shape.** The app mirrors
   every collection locally and parses it with `JSON.parse(x) as T` — a cast,
   not a check. Records from older builds arrive missing required fields
   while TypeScript insists they are complete. One such subscription once
   blanked every page in the app. `normalizeSubs()` in `store.ts` sanitises
   subscriptions at that boundary; **any new collection you add needs the
   same normalisation on the way in.**

## 4. How the app syncs

Local-first. `localStorage` is written synchronously, then Firestore is
updated as a best-effort side effect. A signed-out user gets a fully working
app with no database at all.

Local keys map to collections: `yt.subs`, `yt.history`, `yt.liked`,
`yt.later` (watchLater — the key is *not* `yt.watchLater`), `yt.playlists`,
`yt.notifs`, `yt.dismissed`, `yt.progress`. Local-only, never synced:
`yt.meta`, `yt.bgPlay`, `yt.uid`, `yt:theme`, `yt_lang`, `yt:reach`.

The read path is:

```
signed out            → localStorage
signed in, remote > 0 → overwrite localStorage with remote, return remote
signed in, remote = 0 → localStorage
error                 → localStorage
```

Because an empty remote collection reads as "no data yet" rather than "the
user deleted everything", **deletions do not propagate between devices**, and
`getSubscriptions()` goes further and re-uploads the local list, restoring
exactly what was deleted. If your task touches deletion or multi-device
behaviour, this is the cause, and fixing it needs tombstones or a
"synced at least once" marker — not a tweak.

## 5. Why a failed write here looks like a successful one

This is the most important section in this prompt.

Roughly half the Firestore calls in `store.ts` **swallow their errors** —
`getNotifications`, `addNotification`, `markNotificationAsRead`,
`batchSaveSubscriptions`, `getSubscriptions`, `getHistory`,
`getCustomPlaylists`, `fetchUserWatchLater`, `fetchUserLiked`,
`fetchDismissed`, `savePlaybackProgress` — returning the local cache on
failure. The other half throw a stringified error object.

The consequence: if your change makes the rules reject a write, the app
keeps showing the correct data, because it is reading `localStorage`. The UI
is not evidence. **"I made the change and the app still works" proves
nothing.** Only a server-side read proves anything.

## 6. Verification — required, not optional

Before reporting success, do all of these:

1. **Read the document back from the server**, not from the app and not from
   cache. Confirm the fields you expect, with the types you expect.
2. **Test the rules against the real payloads**, with the Firestore rules
   simulator or emulator, for each of: owner create, owner update, owner
   delete, and **a different uid attempting a read** (which must fail).
3. **Check an existing, previously stored document still updates.** This is
   the test that catches a newly-required field. A change that only works for
   newly-created documents is a broken change.
4. **Confirm you were on the right database** — print the database id used.
   If a collection looks empty, assume `(default)` before assuming data loss.
5. If you changed code: `npx tsc --noEmit`, `npx eslint src/`, `npm run
   build`, and the project's own gate `node tools/fidelity-test.mjs` with
   `BASE_URL` pointing at a running dev server. All must pass.

State explicitly in your report which of these you actually ran, and which
you could not. Do not describe an unverified change as done.

## 7. Already fixed — do not redo

`subscriberCount` was being written as a number while the rules require a
string; it is now coerced to a string and capped at 64 characters at both
write sites in `store.ts`. If you see a `subscriberCountField()` helper,
that is the fix. Leave it.

## TASK

<!-- Describe the change you want here. Be specific about which collection,
     which field, and what the app should do differently afterwards. -->



---

## Appendix — ready-made task statements

Keep the ones you want; delete the rest.

**A. Deploy and verify the rules, and remove the decoy.**
> Deploy `firestore.rules` to database
> `ai-studio-youtubiy-1278634e-3ed7-413d-9d97-686bacfe936e` and confirm the
> deployed ruleset matches the file byte for byte. Then delete
> `DRAFT_firestore.rules`, which is an incomplete older revision that denies
> the `notifications`, `playlists` and `prefs` paths if ever deployed.
> Verify by attempting one write to each of the eight paths as the owner,
> and one cross-user read that must be refused.

**B. Make deletions propagate between devices.**
> Today an empty remote collection is treated as "no data yet", so clearing
> a collection on one device does not clear it on another, and
> `getSubscriptions()` re-uploads the stale local list. Introduce a
> per-collection "synced at least once" marker (for example under
> `users/{uid}/prefs/sync`) so an empty remote can be distinguished from an
> unsynced one, and stop the re-upload when the user has deliberately
> cleared the collection. Add the marker as an optional field. Verify with
> two sessions: delete everything in session A, reload session B, confirm it
> is empty and stays empty after a second reload.

**C. Stop the notifications collection growing without bound.**
> The local cache is capped at 50 but the remote `notifications` collection
> has no cap and is never pruned, so it grows for the life of the account.
> Add pruning — delete notifications older than N days, or keep only the
> newest 200 per user — and say whether it runs on the client at read time
> or as a scheduled job. Verify the collection shrinks after the prune and
> that `getNotifications()` still returns newest-first.

**D. Stop oversized values being rejected instead of trimmed.**
> `syncUserProfile()` truncates email, displayName and photoURL before
> writing, but no other write truncates anything. A video title over 512
> characters, or a thumbnail URL over 2048, is rejected by the rules with
> `permission-denied` — silently in the swallowing paths. Apply the same
> truncation at every write site in `store.ts`, using the exact ceilings in
> `firestore.rules`. Verify by writing a deliberately oversized title and
> confirming the document is stored truncated rather than rejected.
