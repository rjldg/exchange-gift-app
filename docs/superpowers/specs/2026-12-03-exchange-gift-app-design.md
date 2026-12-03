# Exchange Gift App: Design

- **Date:** 2026-12-03
- **Status:** Draft, waiting for approval
- **Repo:** github.com/rjldg/exchange-gift-app
- **Hosting:** Railway

## 1. What this is and why

This is a party game for a Christmas gift exchange. Everyone brings one numbered gift. Instead of drawing names from a hat, the host runs the exchange on one shared screen with two spinning wheels:

- a **names wheel** decides who goes next;
- a **gift wheel** decides which numbered gift that person gets.

The twist is **stealing**. When someone lands a gift, anyone who hasn't had a turn can shout "Steal!" and take it. The person who lost it spins the gift wheel again.

The screen is almost always a TV, driven by a laptop over HDMI or screen-casting. The fallback is a phone. The point is hype in the room: the game should feel like a TV game show, be readable from the couch, and never stall or lose the game halfway through the party.

**Success means** the host runs the whole exchange alone with taps or clicks, and the room can follow every spin and steal from across the room. A refresh or a wrong tap never costs the game.

## 2. Goals, non-goals, anti-goals

**Goals**
- Run the game exactly as the rules in section 3 describe, with one host operating one device.
- Look like a game show on a 16:9 TV (from 1280×720 up to 4K) and work properly on a portrait phone.
- Survive page refreshes (resume where you left off) and recover from mistakes (undo).
- Play sound effects, with a mute button.
- Be hosted on Railway and redeploy automatically when code is pushed to GitHub.

**Non-goals (not being built)**
- More than one device: no live viewer mode, no phone remote, no sync between devices.
- Accounts, logins, or any server-side storage.
- Recording what is inside each gift.
- A limit on how many times gifts get stolen in a chain.
- Removing a player mid-game. If someone has to leave early, the host just plays on their behalf.
- Background music.
- Reloading the page without internet. Once the page has loaded the game works offline, but a reload needs a connection, so there is no service worker.

**Anti-goals (it fails if this happens, even if it technically works)**
- Text too small to read from across the room on a TV.
- The game lost or scrambled mid-party with no way back.
- The host having to dig through menus mid-game, so the game stalls.
- Anything that needs the network after the page has loaded, such as fonts or sounds from a CDN.
- A name or gift coming up twice, or the gift and player counts falling out of step.

## 3. Game rules (the contract)

### Terms
- **Players:** a list of unique names, fixed at setup. Players can be added mid-game but not removed.
- **Gifts:** numbered `1..N`, where N is the number of players. One gift per player.
- **Names wheel:** players who haven't been picked and haven't stolen yet. These are also the only people who can steal.
- **Gift wheel:** gift numbers nobody holds yet.
- **Holdings:** which gift each player holds (at most one each).
- **Current player:** the person whose turn it is: the one the names wheel just picked.

### Flow
1. **Setup.** The host sets a title (default "Gift Exchange", max 40 characters) and the player list. The list starts with 25 sample names: Ana, Ben, Carla, Dan, Ella, Felix, Gabby, Hannah, Ivan, Jasmine, Kyle, Lia, Miguel, Nina, Oscar, Paula, Quinn, Rafael, Sofia, Tom, Uma, Vince, Wendy, Xander, Yumi. You need at least 2 players. START GAME creates gifts `1..N`.
2. **Pick a person.** Spin the names wheel. It lands on player **P**, who comes off the names wheel and becomes the current player.
3. **Pick a gift.** P spins the gift wheel. It lands on gift **G**, which is out of play from that moment, and P now holds G. The **steal window** opens for G. On screen, G's slice stays highlighted during the window and disappears from the wheel when the window closes, before the next spin of the gift wheel.
4. **Steal window for G.** There's no countdown. The window stays open until the host taps NO STEAL or STEAL!.
   - **No steal:** the host taps NO STEAL. G is safe for the rest of the game. Go to step 5.
   - **Steal:** the host taps STEAL! and picks everyone who shouted. Only names still on the names wheel are offered.
     - **One shouter, S:** S takes G at once.
     - **Two or more shouters:** a **steal-off wheel** appears with just those names and is spun. The winner, S, takes G. Everyone else stays on the names wheel and can still be picked, or steal later, including the next gift in this same chain.
     - **After any steal:** S comes off the names wheel and holds G. **G is now safe**, because its steal window closed when it was stolen. P holds nothing, and **P spins the gift wheel again** (back to step 3 with P). The new gift gets its own steal window.
   - **Nobody left who can steal** (the names wheel is empty): this is the last gift. No STEAL! button is shown, and the host taps "SEE RESULTS ▸" to finish.
   - So within a chain, the victim is always the current player P. Each stolen gift is stolen exactly once.
5. **Next turn or game over.** If the names wheel still has names, go to step 2. If it's empty, the game is over and the end screen appears.

### Rules the code must always enforce
- **Gifts left on the wheel = players holding no gift.** This holds at every step:
  - picking a name changes neither number;
  - landing a gift lowers both by one;
  - a steal changes neither, since one player gains a gift and another loses it;
  - adding a player raises both by one.
- **The players holding no gift are exactly the names wheel, plus the current player if they're waiting to spin.**
- Check both rules in code after every action and **fail loudly** if either is ever broken.
- A name or gift that has come off a wheel never goes back on, except through undo.
- Every player ends the game holding exactly one gift, and every gift ends up with exactly one player.
- Every slice on a wheel has the same chance of being picked.

### Adding a player mid-game
- Menu → "Add player". The name goes on the names wheel and gift number **N+1** goes on the gift wheel. The app tells the host to put that number on the new player's gift.
- Allowed at any point during the game except while a wheel is spinning, and not after the game is over.
- The new player can steal straight away, because they're on the names wheel.

### Undo
- Undo reverses the last host action: a spin result, a NO STEAL, a steal or steal-off result, or an added player. It goes back one step at a time, as far as the start of the game.
- It is turned off while a wheel is spinning.
- It can be used to re-spin a result. That's fine, because the host is trusted.

### Saving and resuming
- The whole game is saved in the browser after every action: setup, progress, and undo history.
- When the page opens and a game is in progress, the start screen shows "Resume the game in progress".
- Starting a new game or restarting while a game is saved asks for confirmation with an in-app prompt, not a browser pop-up.
- **Restart** (in the menu) clears the game and returns to the start screen with the same title and players, ready to edit.
- If the saved data is unreadable or from an older version, the app says so and starts fresh. It must never crash or show a blank screen.

## 4. Screens and look

The look was decided with clickable mockups, kept in `docs/superpowers/specs/mockups/`:
- `visual-style.html`, option **C** (the chosen style)
- `layout.html`, option **B** (the chosen TV layout)
- `steal-flow.html` (approved)
- `start-screen.html` (approved)

### Style: "Game Show Stage"
- **Background:** dark red velvet (a radial gradient from about `#a3182b` to `#1c0307`) with faint spotlight beams from the top corners, darkening toward the floor.
- **Wheels:** a gold ring with blinking marquee bulbs, a gold pointer at the top, and a red hub with an icon (★ on the names wheel, 🎁 on the gift wheel).
- **Slice colours** cycle through red `#e63946`, cream `#fff4e0`, green `#1d9a6c`, gold `#f4c430` and blue `#1e6fd9`, each with readable text on top. Two neighbouring slices never share a colour, including the last and first.
- **Fonts:** Bungee for titles, buttons and big names; Montserrat (bold) for wheel labels and body text. Both are **bundled with the app**, not loaded from Google Fonts.
- **Buttons:** red buttons with a gold border and a 3D bottom shadow. The STEAL! button pulses.

### Screens

1. **Start screen.** An editable title (shows "GIFT EXCHANGE" with a pencil, tap to rename). A players card:
   - type a name and press Enter to add it;
   - paste a multi-line list and it splits into names;
   - tap × to remove a name.

   A gifts card that shows "1–N" and updates live, reminding the host to number the gifts. START GAME. A "Resume the game in progress" link, shown only when a game is saved.
2. **Game stage, TV (layout B).**
   - The names wheel on the left and the gift wheel on the right. The active wheel is lit (full colour, blinking bulbs); the other is dimmed.
   - A round SPIN! button between them, with an arrow pointing at the active wheel.
   - A banner at the top centre with the step ("Pick a name" / "Pick a gift") and who's up.
   - Captions under each wheel, e.g. "NAMES · 21 LEFT" and "GIFTS · 22 LEFT".
   - A "Claimed so far" ticker along the bottom.
   - The game title, small, in the top-left corner.
   - Undo, mute and menu buttons in the top-right corner. The menu holds Add player and Restart game.
3. **Steal window.** A gift tag ("#14") at the centre, a pulsing STEAL! button, and a smaller "NO STEAL ▸ NEXT NAME" button. The slice that was won stays highlighted.
4. **"Who's stealing gift #N?" picker.**
   - A pop-up panel over the dimmed stage, with a search box and a grid of eligible names. Tap names to select several.
   - At the bottom: the number selected, CANCEL, and a confirm button. With one person selected it reads "‹NAME› STEALS #N!"; with two or more it reads "STEAL-OFF! (k)".
5. **Steal-off.**
   - A third wheel at centre stage with a silver ring and alternating red and white chase bulbs. The other two wheels are dimmed and blurred behind it.
   - Banner: "STEAL-OFF!" / "Who gets gift #N?". The contenders are listed on the left; on the right are the SPIN! button and the note "Losers stay on the names wheel".
   - The wheel goes away once it has picked a winner.
6. **STOLEN! moment.**
   - A red flash, spinning siren lights in the top corners, and a tilted "STOLEN!" stamp.
   - "‹S› takes gift #N from ‹P›", then a "‹P›, SPIN AGAIN!" button.
7. **End screen.** Not mocked; design it in the same style. The title shown big, a "who got what" list for every player that notes steals ("stole from Dan"), and a New game button.
8. **Phone (portrait or narrow screens).**
   - One wheel at a time, stacked top to bottom: the step, who's up, the wheel (about 80% of the screen width), a full-width SPIN! button, the counts, and the claimed list in a drawer at the bottom.
   - The steal picker slides up from the bottom. The steal-off takes over the whole screen.
   - It has the same states and buttons as the TV version.

### Legibility and sizing
- All TV-layout sizes scale with the screen (sizes relative to the viewport), so a 4K TV looks the same as 1080p, only sharper. **No scrolling** on the TV layout; everything fits on one screen.
- Wheel labels should be as big as the slice allows: bigger when fewer names are left, and shrinking for long names. Aim for at least 18 px on a 1080p screen.
- The name of the person who's up is the biggest text on screen after the title.

### Motion and sound
- A spin lasts about 5 to 6 seconds, starts fast and slows to a stop, with the pointer at the top. **The result is chosen at random before the animation starts**, and the animation lands on it.
- Sounds are generated in the browser (no audio files):
  - a tick each time a slice passes the pointer;
  - a fanfare when a wheel lands;
  - a siren and a sting on STOLEN!;
  - a celebration on the end screen.
- The mute setting is remembered. The first tap (for example START GAME) turns audio on, because browsers block sound until the user interacts with the page.
- Extra celebration effects, such as confetti on landing or at the end, are up to the builder, as long as they stay in the style.

## 5. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | **Runs entirely in the browser**, with game state saved in the browser. Railway only hosts the files. | Simplest, and keeps working if the Wi-Fi drops after the page loads. The game lives in one browser, so you can't switch devices mid-game. |
| B | App plus a small server and database on Railway. | You could switch devices mid-game, but it needs internet all night, has more parts that can break, and costs a little each month. Nothing that was asked for needs it. |
| C | TV display plus a phone remote, synced live. | The host isn't stuck at the laptop, but it's far more work, needs good Wi-Fi, and means designing two screens. |

**A was chosen** because it fits a single shared screen and has the fewest ways to fail on the night. B or C can be added later on top of the same game rules module.

## 6. How it's built (the builder's calls, already made)

- **App:** a single-page app built with Vite, React and TypeScript.
- **Game rules module:** pure TypeScript with no React or browser code. It takes the current state and an action and returns the new state. Undo is a history stack of earlier states. Saving writes the state, with a version number, to `localStorage`. Unit tests use **Vitest**.
- **Wheels:** drawn in SVG so they stay sharp at any size. The spin is animated frame by frame (requestAnimationFrame) with an easing curve, so the code always knows the current angle; that drives the tick sounds.
- **Randomness:** `crypto.getRandomValues`, choosing uniformly from the slices on the wheel.
- **Sound:** generated with the Web Audio API.
- **Railway:** one service linked to the GitHub repo that redeploys on every push to `main`. It runs `npm run build` and serves the built `dist/` folder as static files, using either Railway's built-in static hosting or a tiny static server (builder's choice). It gets a public `*.up.railway.app` address. There are no environment variables or secrets. Set up through the Railway MCP.
- **Repo hygiene:** add `.superpowers/` to `.gitignore`.

## 7. Edge cases (must be handled)

| Case | Behaviour |
|---|---|
| Duplicate names (at setup or when adding mid-game) | Rejected, ignoring case and surrounding spaces, with a message on the spot (e.g. "Ana is already in, so add a last initial"). |
| Blank lines in a pasted list | Ignored. |
| Fewer than 2 players | START GAME is disabled. |
| Very long names | Capped at a length the builder chooses (at least 20 characters). Labels shrink to fit. |
| Picker confirmed with one name | A direct steal, with no steal-off wheel. |
| Picker cancelled | Back to the steal window, with nothing changed. |
| Steal window with nobody left on the names wheel | No STEAL! button. "SEE RESULTS ▸" goes to the end screen. |
| Add player while a wheel is spinning | Turned off until the spin finishes. |
| Add player after the game is over | Not offered. Use New game instead. |
| Refresh mid-spin | On reload, the game picks up from a consistent saved state. Whether it shows the result as already landed or goes back to before the spin is up to the builder. It must never pick something twice or lose a pick. |
| Unreadable or old saved data | Tell the host and start fresh. Never crash. |
| Big groups (more than 25) | Supported. Labels shrink as slices narrow, and the design target is 25. |

## 8. Left to the builder

- Exact screen-size cutoffs between the TV and phone layouts.
- Animation timing and easing, how slices disappear from a wheel, and confetti or particle effects.
- Sound design (pitch, length, volume).
- End screen layout, in the chosen style.
- How wheel labels are sized.
- How the "Claimed so far" ticker copes with many entries (for example, showing the latest few, with the full list on the end screen).
- Project structure, components, and the format of the saved data.
- How static files are served on Railway.

## 9. Calls made during design (for the reader to check)

1. **A stolen gift is safe right away.** Once taken, it can't be stolen again; the next steal window belongs to the gift the victim spins next. Simultaneous shouts are handled by the steal-off.
2. **Only the gift that was just claimed can be stolen.** Earlier gifts are safe once their window closes.
3. **No limit on steals in a chain.** The chain always ends, because every steal uses up a name.
4. **Steal-off losers stay on the names wheel** and can steal again later.
5. **Shouters are picked by tapping their names**, not by typing them, which avoids typos and only lists eligible people.
6. **Undo goes all the way back** to the start of the game, one step at a time.
7. **"Claimed so far" ticker** during the game, plus a full "who got what" list at the end.
8. **The title appears** on the start screen, the end screen, small in the corner during the game, and as the browser tab name. Max 40 characters.
9. **Phones show one wheel at a time.** On TVs both wheels are on stage.
10. **No removing players mid-game, and no reloading without internet** (see non-goals).
11. **The steal window has no countdown.** It stays open until the host taps STEAL! or NO STEAL.
