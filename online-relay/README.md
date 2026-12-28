# Hancock Racing — free-plan multiplayer relay

This Worker uses a SQLite-backed Cloudflare Durable Object per private family room, with the current racing lobby, vehicle, ready-up, host control and race state protocol. It relays only JSON game state, not arbitrary internet traffic. No TURN account, payment details, API token or external secret is needed by the source code.

## Deploy (Cloudflare dashboard)

1. Choose **Workers & Pages** → **Create application** → **GitHub**. Stay on **Workers Free**. Do not activate Realtime TURN or Workers Paid. If asked to upgrade/pay, stop and check with the account owner.
2. Authorize the Cloudflare GitHub app for **only** `SMHANCOCK/Hancock-racing`, then select that repository.
3. Choose `main`, Worker name `hancock-racing-relay`, root directory `online-relay`, leave the Build command empty, and set Deploy command `npx wrangler deploy` (the default). The Wrangler configuration creates a SQLite-backed Durable Object, supported on Workers Free.
4. Select Save and Deploy. Copy the public HTTPS `workers.dev` URL (not your account ID or secret). Opening the URL should show `service: hancock-racing-relay` and `transport: websocket`.
5. Open the [connection test](https://smhancock.github.io/Hancock-racing/online-relay-test.html) on two browsers, enter that same relay URL, host a room, and join from another connection. Test readiness, the 30-second network sample, and the simulated race. Then configure the main game's online endpoint using `online-socket.js` and the staged adapter `garage-transport-relay.js`.

The original game's online transport is intentionally not switched over until the new endpoint has been deployed and verified. Local LAN, Time Trial, Grand Prix and Motorway Mayhem are unchanged.

## Limits

Workers Free has enforced daily request and Durable Object allowances. If they are exhausted the service fails until the limits reset, rather than charging overages. Do not change to Workers Paid. Cloudflare's current quotas: https://developers.cloudflare.com/durable-objects/platform/pricing/ . Each room allows at most four racers, runs for up to two hours, closes when the host disconnects, and expires inactive connections after 30 seconds. Private codes are random eight-character invitations. No room listing or user data persistence. Browser origin checks and per-connection rate limits help prevent abuse, but the public endpoint can still be targeted by non-browser traffic and quota exhaustion is possible. Live connection speed will depend on the network and Cloudflare's chosen room location.

## Local tests

`node --test online-relay/worker.test.js` from the repository root. Mock WebSockets test the game-protocol logic; a deployed cross-network test is still required.
