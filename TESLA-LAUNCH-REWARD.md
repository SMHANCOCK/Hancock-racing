# Tesla Model Y — Launch Control (staging only)
Achievement: `circuit-launch-boosts-20`, profile counter `circuitLaunchBoosts`.
Only approved timed starts in distinct circuit races qualify: Sunset, Metro/London or Cliff; solo GP or online circuit, not Time Trial, Motorway or Football. One launch per account per race ID. No grant from rank, finishes, general boost, drift, account profile writes or leaderboard points.

## Account API contract
```js
import {recordCircuitLaunchBoost} from './accounts.js';
// ONLY after mechanic's trusted verification:
const profile = await recordCircuitLaunchBoost(env, account.id, stableRaceId, {
  mode: 'online', // or 'offline-gp'
  track: room.track
});
```
The private AccountStore transaction deduplicates mode+race ID and derives the car entitlement at 20. No public HTTP account action or leaderboard category is exposed. In online relay, after persistence, call existing `applyAccountUnlock(accountId,null,profile)`; private snapshot `accountCircuitLaunchBoosts` prompts an authenticated profile refresh and existing reward notice displays the new car.

## Integration intentionally pending design approval
- Online: use relay-owned room.round and startAt plus observed input transition/receipt. A player must be an authenticated, non-disconnected circuit participant. Set one final per-round launch decision; a held throttle or replayed packet cannot generate an extra reward. Apply bounded latency compensation chosen by mechanic design; **do not trust client success booleans or claimed timestamps alone**. Use the stable relay event ID (room ID + round), not arbitrary client run IDs.
- Solo GP: existing mechanics and account leaderboard are client-calculated. Server-issued one-use run token and bounded press timing evidence can limit replay for connected solo play, but disconnected play cannot be independently attested. If allowing offline queued evidence, state the limitation and deduplicate against a stable run ID. Do not quietly accept arbitrary grant requests. Choose exact policy after timing design approved.
- Actual successful launch, reward animation, input timing and public solo submit path are NOT wired by this staging patch. Preserve current game until approval; mechanical integration should be a separate tested release.

## Approved mechanic wiring
- 600 ms inclusive-before-green window; no credit at/after green. Authenticated online circuit polls carry independently observed released baseline and press edge with original signed offset, then a separate held-at-green report. Authority compares edge receive time to owned startAt (100 ms estimated clock skew, 500 ms maximum transit), restricts round/account/track/mode, invalidates releases, and issues at most one terminal decision per round. Account writes are asynchronous, deduplicated, and retry on later polls.
- Offline GP authenticated POST /v1/accounts/launch-boost, with mode offline-gp, stable eventId, circuit track, bounded pressOffsetMs, heldAtGreen true. Client queues stable proofs scoped to account ID during network outages, retries on reconnect, and refreshes profile after authority success. Server applies session/IP rate limits and a 2.5-second interval between distinct offline accepted reports, plus persistent dedupe. Offline client input is **not independently verifiable**; same client trust model as offline GP results. Browser-modified clients also could fabricate online control messages, despite the server timing/identity checks.
- Health marker circuitLaunchRewardVersion:1. No changes to unrelated modes or simulation.
