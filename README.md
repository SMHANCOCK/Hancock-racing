# HANCOCK Racing Co.

Browser-based arcade racing game — production release v19.022.

**Play:** https://smhancock.github.io/Hancock-racing/

Grand Prix, Time Trial (existing public leaderboard), and local multiplayer with the garage, car colours, circuit settings, live results, and automatic rematches. Open the same game link on each device. LAN mode uses a direct WebRTC connection between devices, with internet access required for signalling and game assets. No dedicated computer server or join code is required. See [LAN mode notes](LAN-README.md).

GitHub Pages serves `index.html` and `play.html` from the repository root. The latter keeps the multiplayer connection and fullscreen shell alive when changing circuits.

**Previous solo release:** [v14.9.33](https://smhancock.github.io/Hancock-racing/legacy-v14.9.33-play.html). The separate garage LAN test URL remains available.

Controls: touch or mouse buttons, keyboard (WASD/arrows, Space for drift, Escape for pause/back), or a browser-compatible controller (left stick/D-pad, A/RT accelerate, B/LT brake, RB/LB drift, Start pause; A confirm, B back in menus). The controller uses the browser Gamepad API; unusual mappings may need device-specific calibration.

LAN performance: 25 Hz target pose updates with bounded interpolation/extrapolation, one request in flight, and automatic mobile render scaling only when sustained frame times are slow. Add `&lanStats=1` to the play URL for FPS, round-trip latency and render scale.

Garage: 13 selectable vehicles including the Ford Fiesta Mk7 (2013), default yellow-gold `#c9ad16`, and Ford Focus Mk2 (2009), default deep navy-black `#18242f`, Peugeot 406 Coupé, default metallic blue `#4d8eaf`, and Citroën Synergie, default metallic royal blue `#2858a6`.
