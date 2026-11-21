# Sled challenge result inbox

The user approved the first proposed follow-up with “진행해”: save a friend's completed challenge result, show it on a later visit, and let the recipient counter-challenge with one action. Cooperative castles and public beach discovery remain separate work.

## Experience

Keep the signup-free guest identity, existing beach, ghost races and glass sheets. Add a private “도전 결과함” entry to the current menu and records sheet. A small unread badge on the existing menu makes returned results discoverable without opening a modal over movement, photography or a race. Result cards compare the friend's completed attempt against the exact original shared record, not the recipient's subsequently improved best. One “이 기록에 도전” action prepares a server-owned counter-challenge and travels directly to the sled start. Closing/backgrounding while that request is pending cancels automatic presentation/travel.

Checking the list does not silently mark everything read. A separate “모두 확인” action acknowledges only the displayed receipt versions. Repeated attempts on one source challenge coalesce per challenger; a genuinely newer attempt becomes unread again. Empty, loading, failed, disconnected, stale-result and expired-result states retain useful retry/return paths. Existing photos, wardrobe, boat replies and live rematches remain usable.

## Approach and decisions

The accepted direction extends the existing saved challenge system. A new large activity would leave the existing share-back gap open; a public beach depends on concurrent visitors. These alternatives are deferred, not included in this implementation.

Engineering defaults: keep the latest result per source token and canonical challenger, at most 32 receipts per recipient and 512 per room, for 30 days. Counter links retain the existing seven-day lifetime. Add a `kind` to existing challenge rows so counter links have a separate 512-per-room budget and do not consume the eight manually created share cards. Existing immutable links may be reused for the same owner and recorded attempt.

## Authority and contracts

- `GET /sled` adds `inbox: {revision, unreadCount, entries}` while preserving `best`.
- Entries contain `{id, version, challengerNickname, targetTimeMs, timeMs, deltaMs, completedAt, expiresAt, unread}`. IDs are opaque 32-character lowercase hex. Versions and per-owner revisions are durable increasing integers. Lists omit guest IDs, source tokens, private letters and full replay records.
- `POST /sled` accepts `{action:'ack-results', receipts:[{id,version}]}` (at most 32) and returns `{inbox}`. Only exact versions belonging to the current canonical recipient are acknowledged.
- `POST /sled` accepts `{action:'counter-challenge',receiptId,version}` and returns `{challenge,inbox}`. It uses the stored completed attempt, is owned by the actual challenger, and requires current receipt ownership/version. Old/missing/expired receipt errors are explicit.
- Private WebSocket `{type:'sled-inbox',inbox}` updates only the recipient's own sessions. No public race/snapshot contains the private owner binding or inbox.
- A private `challengeRun` binding in the sled checkpoint freezes source owner, challenger, token and startedAt at validated admission. Settlement saves the validated replay, inbox outcome, PB and result checkpoint in one synchronous transaction. Source expiry/pruning during a ride must not lose the result. Self-challenges produce no inbox event. Duplicate settlement does not duplicate or re-mark a result unread.
- Guest recovery keeps canonical ownership. A recovery target with inbox identity is not empty. Client inbox revision guards prevent late HTTP data from resurrecting unread state or replacing a newer live result.

## Validation

Real SQLite/room tests cover authority, coalescing, caps, expiry, private delivery, idempotency, recovery, acknowledgements racing with new attempts and counter-link quota independence. Client tests cover strict parsing, state freshness, error recovery, explicit acknowledgement and safe text rendering. Real browser runs cover two independent guests playing at different times, owner return/reload, one-action counter-challenge, hidden/closed request cancellation and portrait/landscape/fine-pointer desktop layouts. Run the existing release checks before the already-authorized production deployment. Browser checks do not measure physical-phone heat or battery.
