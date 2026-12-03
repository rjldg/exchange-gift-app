# Exchange Gift: Looks, Motion and Quality-of-Life Design

- **Date:** 2026-12-03
- **Status:** Draft, waiting for approval
- **Builds on:** `2026-12-03-exchange-gift-app-design.md`. The game rules are unchanged. This document replaces that one's single "Game Show Stage" style with three selectable looks.
- **Live app:** https://exchangegift.up.railway.app (deploys from `main`)

## 1. What this is and why

Exchange Gift is now a public link that any group can use for its own party. This revamp does three things:

1. **Lets each group pick a look.** There are three complete looks: Cozy Classic, Winter Night Lights and Game Show Stage. Choosing one changes the whole presentation, not just the background.
2. **Makes the screen feel alive.** The backdrops move gently all the time, react to spins, landings and steals, and the screens move smoothly from one step to the next instead of jumping.
3. **Removes friction for hosts** running the game on a TV from a laptop, or from a phone.

**Success means:** a group picks the look that fits its party, and the TV feels like a live show. The spin stays perfectly smooth on an ordinary laptop, and the host can run the whole game without fighting the browser.

## 2. Goals, non-goals, anti-goals

**Goals**
- Three complete looks, each with its own backdrop, wheel ring and lights, slice colours, hub, buttons, pop-ups, fonts and steal alarm (section 4).
- A look picker on the start screen and in the in-game menu. The choice is remembered on that device, and the default is Game Show Stage.
- The motion system in section 5: moving backdrops, reactions to game events, smooth transitions, mouse-follow depth, tap sparkles, respect for "reduce motion", and a lighter mode for slow devices.
- Seven quality-of-life features (section 6): fullscreen, keep the screen awake, keyboard and clicker shortcuts, copy results, comma-separated name lists, a full claims list mid-game, and shuffled names on the wheel.

**Non-goals (not being built)**
- Any change to the game rules, steals or undo behaviour.
- More than three looks, or custom uploaded backgrounds.
- Different sound effects per look: every look keeps the current sounds.
- Syncing the look between devices, or saving it with a game. The look belongs to the device.
- Background music, a volume slider, installing as an app, or reloading without internet.
- Tilting the phone to move the background: it needs a permission prompt.

**Anti-goals (it fails if this happens, even if it technically works)**
- The wheel spin stutters or drops frames because of background effects.
- Wheel labels, banners or buttons become harder to read because of a busy backdrop.
- Motion that makes people queasy: shaking or flashing beyond the short steal alarm, or ignoring "reduce motion".
- Existing saved games fail to load. The save keys stay exactly as they are.
- Anything loads from the network after the page loads. All new fonts are bundled.

## 3. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Each look is a **settings object plus CSS variables**, with its **own backdrop component** built from layers animated by CSS. Reactions to spins change the **playback speed of the running animations** (`Animation.updatePlaybackRate`). | This is exactly how the approved demo pages work. No new libraries, the animations run on the graphics chip, and "reduce motion" is easy to honour. Each look's styling has to be maintained separately. |
| B | One canvas or WebGL renderer for all the background effects. | Finer control over thousands of particles, but much more code, harder to test, and it competes with the wheel for the same frame budget, which is the stutter risk. |
| C | Add an animation library (Framer Motion or GSAP) for the transitions. | Slightly richer transitions, but it adds 30 to 60 KB to download and mostly repeats what CSS already does. |

**A was chosen** because the user handed over the "how" and A matches the approved demos with the least risk to the spin.

## 4. The three looks

The approved demos are reference material. Open them in a browser; they contain exact CSS values.
- `docs/superpowers/specs/mockups/looks-and-motion.html`: all three looks with motion. **For Game Show Stage, use only its wheels, buttons and fonts; its backdrop is replaced by the next file.**
- `docs/superpowers/specs/mockups/game-show-backdrops.html`: **option 2, "LED wall and sunburst"** is the Game Show backdrop. Options 1 and 3 were rejected.

### 4.1 What each look sets

| | Cozy Classic (`cozy`) | Winter Night Lights (`winter`) | Game Show Stage (`gameshow`, default) |
|---|---|---|---|
| **Backdrop base** | radial green `#1f6046 → #0f3828 → #061a10` | vertical navy `#050919 → #0d1846 → #1f2d6e` | radial red velvet `#a3182b → #5e0b17 → #1c0307` (as today) |
| **Backdrop layers** | about 11 blurred gold lights drifting slowly, plus 2 snow layers (near falls faster) | twinkling stars, 2 blurred aurora bands drifting (teal-blue and violet-pink), a snowy hill strip at the bottom, 2 snow layers, and string lights in 2 swags across the top | a faint LED dot wall, a bright diagonal wave sweeping across it (~5 s), slow sunburst rays behind the centre (one turn per ~50 s), 2 sweeping spotlights, and a darker floor |
| **Slice colours** (fill / text) | `#b3202a/#fff6e6`, `#f3e9d2/#7a1219`, `#1f6b47/#fff6e6`, `#d4a73a/#3a2805` | `#ff4d6d/#fff`, `#2ec4b6/#04211e`, `#4361ee/#fff`, `#ffbe0b/#2b1d00`, `#9b5de5/#fff` | as today (`SLICE_COLORS`) |
| **Wheel ring** | gold band `#d4a73a` with a darker `#8a6a1c` outer edge | white band `#eef4ff` with a light-blue `#9db7ff` edge and a soft blue glow | gold gradient band (as today) |
| **Wheel lights** | 14 soft twinkling sparkles on the gold band | 22 string-light bulbs just outside the ring, cycling `#ff4d6d #ffbe0b #2ec4b6 #4361ee #9b5de5` | 28 marquee bulbs (as today) |
| **Hub and pointer** | cream hub, gold star (names) and gold gift (gifts); gold pointer | white hub, blue snowflake (names) and blue gift (gifts); white glowing pointer | as today |
| **Fonts** | Playfair Display italic 900 for the title, headline and stamp; Montserrat 600–800 for everything else | Fredoka 500–700 for everything | Bungee and Montserrat (as today) |
| **Main buttons** | gold gradient (`#f7dc8a → #c9962c`), dark green text `#12382a` | pink-to-orange gradient (`#ff4d6d → #ff9f1c`), white text, warm glow | red with gold border (as today) |
| **Pop-ups and cards** | deep green (`#0f3828 → #061a10`), gold border | deep navy (`#0d1846 → #050919`), light-blue border `#9db7ff` | deep red with gold border (as today) |
| **Text accents** | gold `#e8c15a`, cream `#f6ecd9` | white, yellow `#ffd166` | gold `#ffd84d`, cream `#fff4dc` |
| **Stamp text** | "Stolen!" | "STOLEN!" | "STOLEN!" |
| **Confetti and sparkle colours** | gold, red, green, cream | the 5 slice colours plus white | gold, red, green, white |

- All the colours above, and the existing colours hard-coded in the wheel, buttons, pop-ups, start screen, game screen, steal screens and end screen, move into the look settings and CSS variables. **No component may hard-code a look-specific colour.**
- **The steal-off wheel looks the same in every look:** silver ring with red and white chase lights, because it's the alarm moment. It still uses the active look's fonts.
- Hub icons are SVG shapes, not emoji, so they look the same on every device. The snowflake is new.
- The wheel's SVG `viewBox` must leave room for the Winter bulbs, which sit outside the ring.
- New fonts must be bundled (for example `@fontsource/playfair-display` italic 800/900 and `@fontsource/fredoka` 500/600/700). Nothing may load from Google Fonts.

### 4.2 Picking a look
- **Start screen:** a "Look" row with three swatch cards (a small colour preview and the look's name, with the current one marked). Tapping one switches the whole start screen right away.
- **In-game menu:** a "Change look" item that opens the same three choices. Switching mid-game cross-fades over about 0.4 s and never interrupts or changes the game.
- **Remembered per device** under the new storage key `gift-exchange:look`, holding `cozy`, `winter` or `gameshow`. A missing or unknown value falls back to `gameshow`. If storage is blocked, the choice still works for that visit.

## 5. Motion

Everything here follows the demo pages. Timings are starting points, and the builder may tune them.

| When | What happens |
|---|---|
| **Always (idle)** | The look's backdrop loops gently (section 4.1). The lit wheel's lights twinkle, chase or blink; the dimmed wheel's lights are paused. |
| **A spin starts** | All backdrop loops and the lit wheel's lights speed up to about 4× without jumping (playback rate, not a restart). They drop to about 2.2× around 60% of the spin, and back to 1× when the wheel stops. |
| **A wheel lands** | A soft flash in the look's colour (about 1 s) and confetti in the look's colours from the top of that wheel. Winter's string lights also blink together briefly. |
| **A steal happens** (the "STOLEN!" moment, after a single steal is confirmed or a steal-off lands) | A red alarm flash pulses about four times over about 2.2 s, the game area gives two short shakes, and the stamp pops in. Each look adds its own touch: Cozy's gold lights turn red; Winter's string lights turn red and blink; Game Show's LED wall and rays turn red and sirens spin in the top corners. The existing STOLEN! overlay content and button stay as they are. Its corner sirens show only in Game Show Stage; Cozy and Winter use their own backdrop reactions instead. |
| **Step changes** | The banner's kicker, headline and sub-line slide up and fade in, one after another. Wheels fade over about 0.6 s as they switch between lit and dimmed. A won slice pops out (shrinks and fades, ~0.4 s) before it leaves the wheel. Pop-ups, the picker and menus scale and fade in (~0.2 s). Moving between the start, game and end screens cross-fades. |
| **Mouse moves over the screen** | The backdrop's three depth layers shift slightly with the pointer (far, mid and near layers by about 0.8, 1.6 and 2.8 units of the canvas scale), easing over about 0.6 s. This only happens with a mouse; a touch drag does nothing. |
| **Click or tap on empty backdrop** | A small burst of about 16 sparkles in the look's colours where you clicked. Clicks on buttons, wheels and text do not sparkle. |

**Reduce motion.** When the device asks for reduced motion (`prefers-reduced-motion: reduce`):
- the backdrop loops are paused (a still backdrop), and there's no mouse-follow, no shake and no sparkles;
- confetti is reduced to a small burst;
- the wheel spin and the result still play, because they're the game itself, and fades are allowed.

**Slow devices.** After the screen loads, the app watches frame timing for a few seconds while idle. If it's running below about 45 frames per second, it switches to a **lite mode** for the rest of the visit: no blur on lights and auroras, half the snow, stars and glitter, no mouse-follow, and smaller confetti. Lite mode also kicks in if spins themselves run slow. The spin always takes priority.

## 6. Quality-of-life features

1. **Fullscreen.**
   - A button in the top-right corner controls on every screen (start, game, end) and on the phone top bar, labelled "Full screen" or "Exit full screen" for screen readers. The **F** key toggles it.
   - It's hidden where the browser can't do it (`document.fullscreenEnabled` is false, as on iPhone Safari).
2. **Keep the screen awake.**
   - While the game or end screen is showing, request a screen wake lock. Ask again whenever the page becomes visible after being hidden, and release it on the start screen.
   - If the browser refuses or doesn't support it, do nothing; this is a nice-to-have, so no message is shown.
3. **Keyboard and clicker shortcuts** (presenter clickers send →, PageDown or Space).
   - **Primary action** (Space, Enter, → or PageDown) does whatever the main button on screen does:
     - SPIN! on the names or gift wheel;
     - "NO STEAL ▸ NEXT NAME" or "SEE RESULTS ▸" in the steal window;
     - "‹NAME›, SPIN AGAIN!" on the STOLEN! overlay;
     - SPIN! in a steal-off.
   - **S** opens the steal picker (in the steal window only). **U** and **Ctrl/Cmd+Z** undo. **M** toggles mute. **F** toggles fullscreen. **Esc** closes the open pop-up, as today.
   - Shortcuts are ignored while typing in a text box, and while a pop-up is open (except Esc). They do nothing while a wheel is spinning.
   - **F** works on every screen. All other shortcuts work on the game screen only.
   - Space and Enter must not also click whatever button happens to have focus; the shortcut wins.
   - ←, PageUp and Backspace do nothing, so a clicker's "back" button can't accidentally undo.
   - The in-game menu lists the shortcuts in a short "Keyboard shortcuts" section.
4. **Copy results.**
   - The end screen gets a "COPY RESULTS" button that copies plain text for pasting into a group chat:
     ```
     {title} - who got what
     #1 Ana
     #2 Ben (stole from Dan)
     #3 Carla
     ```
     Rows are sorted by gift number, with "(stole from X)" added when the gift was stolen.
   - On success, show "Copied! Paste it in your group chat."
   - If copying fails, show the same text in a selectable box with "Couldn't copy automatically. Select the text and copy it."
5. **Comma-separated names.**
   - Pasting or typing a list separated by commas, semicolons or line breaks adds each name, for example "Ana, Ben, Carla" + Enter, or a pasted chat message.
   - The same duplicate and length rules apply, with the same "Added / Skipped" message.
   - Names containing commas are no longer possible; that's acceptable.
6. **Full claims list mid-game (TV).**
   - Clicking the "Claimed so far" strip at the bottom opens a "WHO HAS WHAT" pop-up listing every claim in the order it was claimed, with "(stole from X)" notes and a count.
   - It closes with Esc, a close button, or clicking outside.
   - On the phone layout, the existing drawer already does this.
7. **Shuffled names on the wheel.**
   - When a game starts, the names wheel's slice order is shuffled once with the same fair random source used for spins, so an alphabetical list doesn't look alphabetical on the wheel. Every new game or restart shuffles again.
   - Late joiners are added at the end.
   - The players list on the start and end screens keeps the order people were added in.
   - The gift wheel stays in number order.
   - Picks are equally random either way; this is purely how it looks.

## 7. Constraints

- Existing save keys (`gift-exchange:game`, `gift-exchange:setup`, `gift-exchange:muted`) and the saved game format stay unchanged. Games saved before this update must load and resume.
- TV layout rules stay as they are (16:9 canvas, `--u` units, no scrolling). Backdrop layers may overflow the canvas, but must never cause page scroll.
- Text contrast on every look is at least as readable as today. Wheel labels stay at least 18 px tall on a 1080p screen with 25 players.
- Every existing test keeps passing. New behaviour needs tests: look settings complete for all three looks, look persistence, shortcut mapping per phase, results text format, comma parsing, shuffle with an injected random source, and wake-lock and fullscreen wrappers with fake browser APIs.
- Visual check before finishing: each look at 1920×1080, 1280×720 and 390×844, a spin, a steal and a steal-off, with reduce motion on and off.

## 8. Left to the builder

- Exact animation timings, easing, particle counts and layer sizes, within what the demos show.
- How the look settings are structured in code (CSS variables only, TypeScript objects, or both), as long as no component hard-codes a look colour.
- The frame-rate measurement method and lite-mode cutoff (around 45 fps).
- Design of the swatch cards and the "Change look" menu, in each look's style.
- Exact SVG shapes for the snowflake hub and the Cozy sparkles.

## 9. Calls made during design (for the reader to check)

1. **The steal-off wheel looks the same in every look** (silver with red and white chase lights), with the look's fonts.
2. **Sounds are the same in every look.**
3. **Mouse-follow and tap sparkles stay in**, but are mouse-only (follow) and off under reduce motion.
4. **← / PageUp / Backspace do nothing**, so a clicker's back button can't undo by accident. Undo is U or Ctrl/Cmd+Z.
5. **The look belongs to the device**, not to the game: two devices can show the same game in different looks.
6. **Names can no longer contain commas**, because commas now separate names.
7. **Shuffling only changes the names wheel's slice order**; the gift wheel stays 1, 2, 3, ...
