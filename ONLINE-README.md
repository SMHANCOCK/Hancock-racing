# Hancock Racing Co. — Online Family Race

## Play over different Wi-Fi networks
1. Open the main game with the latest version on every device.
2. Choose **Multiplayer → Online Family → Host Room**.
3. Pick a circuit and lap count, create the room, then tap the displayed code to copy it.
4. Guests choose **Multiplayer → Online Family → Join Room**, enter the code and racer name, then join.
5. Everyone taps **Ready Up**. The host starts the race. Keep the host tab open and in the foreground.

Room codes are eight randomly generated characters and are not publicly listed. A room supports two to four racers. They are invitation codes, not account authentication; share only with your family.

## Connection reliability
The free default uses the existing PeerJS signalling service and Cloudflare/Google STUN for direct encrypted WebRTC connections. Online matches do not use the LAN public-IP identifier. The host is still authoritative. Local steering/acceleration is immediate; remote cars use an adaptive interpolation buffer. Some carrier-grade NATs, symmetric NATs and corporate/firewall networks cannot establish a direct connection. No relay service is active by default.

For reliable fallback, configure `ONLINE_RELAY_ENDPOINT` in `online-network.js` to an HTTPS endpoint controlled by the game owner. It must issue short-lived WebRTC ICE credentials to authorized game users, return `{"iceServers":[{"urls":["turn:example.org:3478","turns:example.org:443?transport=tcp"],"username":"temporary-user","credential":"temporary-password"}]}`, and permit the GitHub Pages game's origin. Use real TURN endpoints from your chosen provider, not the example. Enforce appropriate authorization, quota/rate limits, monitoring, and expiry on the server; CORS alone is not authorization. Never put permanent TURN provider keys or passwords in this public repository. When a relay is configured WebRTC still prefers the direct route, using TURN only if required. Internet jitter and outages can still affect a race.

The original same-Wi-Fi LAN discovery and direct-only transport remain available.

## Lightweight connection test

Open `online-test.html` on a second browser/device or remote browser. Join the game's private room as **NETWORK TEST**, then choose Ready Up or run the 30-second racing-rate request test while still in the lobby. The client can also host a one-lap Sunset test room. During a race it sends valid test-driver positions around the chosen circuit and finishes automatically. It does not require WebGL. Guest metrics show median and 95th-percentile application request RTT, average successive RTT variation, successful requests and timeouts. These are not raw UDP packet-loss measurements. In host mode local request latency is not Internet latency; monitor the real guest's lobby ping and the diagnostic's remote car update intervals during a race.
