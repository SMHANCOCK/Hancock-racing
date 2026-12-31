# Top Gear Test Track — Dunsfold, Surrey (UK)

This original circuit recreation uses the UK Dunsfold figure-eight, not the Australian Top Gear track. It is a game-scaled interpretation of the classic television-era airfield, not a survey or a statement about the airport's present-day condition.

## Visual and circuit references

- Steve's supplied UK aerial map (Google 2009 viewpoint) and black/white track plan. The tracing uses the visible sequence of Crooner Curve, Wilson, Chicago, Hammerhead, Follow Through, Bentley, Bacharach and Gambon. No reference photography is embedded in gameplay.
- [Top Gear: complete guide to the test track](https://www.topgear.com/car-news/big-reads/tg-tv-your-complete-guide-top-gear-test-track) — official description of the original Dunsfold layout and named corners.
- [The Maserati Stig Lap — Top Gear / BBC Studios](https://www.youtube.com/watch?v=xE5bdcVC0ts) — official television-era lap footage, reference for the open runway and fast corner sequence.
- [The Stig takes the F1-style Lotus round the track — Top Gear / BBC](https://www.youtube.com/watch?v=1E0PFLbGXyA) — additional official lap footage reference.
- [Dunsfold Airfield History Society: Top Gear track archive](https://dunsfoldairfield.org/tag/top-gear-track/) — historical runways and tethering/airfield context.
- [UK Planning Inspectorate report, Dunsfold Park (2018), p. 23](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/695972/18-03-29_DL_R_Dunsfold_Park_3171287.pdf#page=23) — confirms parked Boeing 747 and VC10 aircraft on subsidiary runways, open grass runway area, extensive perimeter taxiways and northern commercial buildings.
- [UK AAIB historical aerodrome description](https://assets.publishing.service.gov.uk/media/5422f0c6ed915d137100030f/1-1977_G-BCUX.pdf#page=11) — runway designation 07/25, extensive grass and woodland surrounding Dunsfold.

## Registration and gameplay

The 900-pixel supplied map was registered into game-world coordinates using x=(pixelX−455)×0.72 and z=(pixelY−310)×0.72. The route uses 57 control points and the existing game Catmull–Rom spline, resulting in approximately 1,435 game-world units per lap, scaled for Hancock Racing rather than the actual 1:1 circuit length. Nominal racing corridor is 24 game units wide, with the wider visual airfield runway underneath. The existing race physics, car controls and AI planner are shared with other circuits.

The Chicago/Follow Through crossover uses a cyclic local projection window around the driver's previous progress instead of the ordinary global nearest-track lookup. Eight ordered on-road sector gates and the finish wrap validate progress; leaving the painted route invokes the existing off-road recovery. This prevents a nearby crossover branch from awarding a half-lap jump. Top Gear is a standalone selectable circuit in offline GP/time trial and online circuit races; it does not change the five-event Sunset Cup.

All objects (runway texture, paint, trees, hangars, cones, tyre walls, clouds and two parked jumbo aircraft) are newly built procedural artwork. The aircraft are representative 747-style static props rather than reused licensed 3D models. Repetitive aircraft parts are baked per material; distant woodland and clouds are instanced for mobile rendering. The actual browser preview captures the rendering from the existing game entry point.

## Celebrity-era barrier refinement (v19.171)

The [official Top Gear circuit guide](https://www.topgear.com/car-news/big-reads/tg-tv-your-complete-guide-top-gear-test-track) describes old stacked tyres, orange cones, painted lines and the fast passage by the Follow Through tyre wall. Its [Follow Through photograph](https://www.topgear.com/sites/default/files/styles/media_embed/public/trackpics2.jpg?itok=LGE6lThm) shows a substantial black tyre wall; [second-to-last corner photograph](https://www.topgear.com/sites/default/files/styles/media_embed/public/trackpics6.jpg?itok=ilpVW-dq) shows long bundled rows. [The official guide's track photo](https://www.topgear.com/sites/default/files/styles/media_embed/public/trackpics5.jpg?itok=SG6W-WDL) also shows narrow red-and-white kerb paint. The [Dunsfold Airfield History Society](https://dunsfoldairfield.org/top-gear/) identifies steel-covered Harrier tethering pads visible approaching Hammerhead. Period footage reference: [Michael Gambon celebrity lap](https://www.youtube.com/watch?v=3W7pLkFkVjg).

The recreation replaces short sparse tyre piles with longer three-high rows and narrow painted corner kerbs, plus small flush tethering pad details. Tyre positions are a game-scale interpretation, not exact surveyed counts; placement checks the whole route and keeps every collision radius outside both racing branches, including Chicago and Bentley. No invented full-height concrete blocks obstruct the track.
