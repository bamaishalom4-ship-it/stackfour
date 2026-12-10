# Stack Four — Visual & Experience Upgrade Changelog

## Board
- Built a four-layer physical tabletop board: recessed dark backplate, intermediate disc layer (so falling discs genuinely slide behind the front plate), dynamically generated SVG `<mask>` cut-through front plate, and interactive column/win overlay.
- Added bevelled multi-stop molded plastic gradients, a top-lip specular sheen, per-hole upper inner shadows and lower catchlight rims, molded stand feet, and a soft elliptical table contact shadow.
- Added responsive `ResizeObserver` scaling so Classic (7×6), Grand (9×7), and Quick (5×5) boards always fill the largest centered area from 320 px to 1440 px without scrolling.

## Discs
- Crafted tactile glossy chips with 3D spherical lighting, milled outer coin rims (`repeating-conic-gradient`), recessed central coin dishes, curved specular highlights, and drop shadows.
- Added distinct inline-SVG colour-blind symbols (**ring** for Player 1, **diamond** for Player 2) displayed on both discs and player avatar badges when Colour-Blind Symbols is enabled.

## Background & Layout
- Designed a warm dark tabletop surface with a soft overhead spotlight behind the board, subtle edge vignette, and low-opacity SVG `feTurbulence` film grain (no flat black).
- Implemented full-height `100dvh` mobile-first layout with safe-area insets, ≥ 44 px tap targets, spring-animated bottom sheets with grab handles, and a tidy desktop side panel at ≥ 1024 px.
- Upgraded the match HUD into a tactile tug-of-war score bar with inset track, spring-animated glossy knob, SVG player/bot avatars, and tabular numerals.

## Typography
- Paired **Baloo 2** (700, 800) for display headings, turn banners, results, and big scores with **Plus Jakarta Sans** (500, 600, 700) for UI/body text (`display=swap`, fallback stacks, `tabular-nums`, `text-wrap: balance`, ≥ 14 px interactive text, ≥ 12 px micro labels).
- Added a "Stack Four" title wordmark accompanied by an animated 4-disc stack SVG logo mark.

## Motion & Audio
- Added GPU-composited (`transform` & `opacity` only) gravity drop physics with row-scaled duration, landing squash, bounce settle, and a subtle board micro-shake on impact.
- Added sequential winning-disc lift & glow, animated winning-line capsule draw, soft confetti burst, and a brief slow-motion beat before presenting the Result sheet.
- Added pointer-eased preview disc tracking (`requestAnimationFrame` lerp), column hover spotlights, sliding/crossfading turn banner, and active-player avatar pulse.
- Full support for `prefers-reduced-motion` and an in-app Reduced Motion toggle.
- Built a warm Web Audio synthesizer generating filtered wood/plastic drop clacks, soft hover ticks, undo pops, and wooden marimba win chords (with mute toggle).

## Themes
- Upgraded **Classic** (walnut table, royal blue board, ruby & sunlit gold), **Ocean** (abyssal slate, teal board, coral & seafoam pearl), **Ember** (smoked hearth, forged bronze, molten tangerine & champagne amber), and **Mono** (architectural slate, matte graphite, alabaster ivory & smoked pewter).
- Added **Midnight Neon** (deep indigo tabletop & board, electric cyan & vivid magenta discs with subtle bloom), all powered strictly by CSS custom properties and tuned for WCAG AA contrast.
