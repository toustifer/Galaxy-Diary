# Pinch Lock Open Browse Design

## Context

The current galaxy browsing flow already supports:

- single-finger pointing to highlight the nearest artifact
- pinch to open the currently highlighted artifact
- fist to close opened content

This is too direct for the intended interaction. The desired browsing flow should make "selection" and "open" two separate gesture phases, with stronger visual feedback around which artifact is currently captured.

This design only covers browsing and opening existing artifacts. It does not change:

- voice input flow
- artifact creation flow
- artifact type selection flow
- the current three.js artifact rendering direction

## Goal

Introduce a two-step browse interaction:

1. pinch to attract and lock the nearest artifact
2. while still pinching, spread the pinch quickly to open that locked artifact

The user should clearly see which artifact is locked before the full content opens.

## User Flow

### Browsing

- In `browsing`, the user can still use a single pointing finger to graze nearby artifacts.
- Pointing continues to create a repulsion or sweep effect, but it does not open content.
- No artifact is considered selected just because it was grazed.

### Locking

- When the user performs a pinch near an artifact in `browsing`, the system finds the nearest artifact within a lock radius.
- If an artifact is found, it becomes the locked artifact for the current pinch cycle.
- Once locked, the system must not switch to another artifact until the pinch cycle ends.
- The locked artifact shows a floating label near the star or comet.

### Locked Preview

The floating label should contain:

- artifact title
- reopen time or created time in a short readable format

The locked artifact also gets a stronger visual state:

- brighter glow
- slightly enlarged body
- stable focus so nearby artifacts do not compete

### Opening

- While the artifact remains locked, the system measures pinch distance over time.
- If pinch distance expands quickly enough from the lock baseline, the system treats that as a spread-open gesture.
- Only `locked artifact + spread-open detected` can transition into opened content.
- The full text then opens using the existing opened artifact presentation.

### Closing

- While content is opened, `fist` closes the artifact and returns to `browsing`.
- If the pinch is released before spread-open happens, the lock is cancelled and the interface returns to `browsing`.

## Interaction Model

### State Intent

The browse interaction conceptually becomes:

1. `browsing`
2. `artifact-locked`
3. `opened`

This does not require exposing all of these as large global app modes if local UI state is sufficient, but the implementation must preserve these semantic phases.

### Lock Cycle

Each pinch cycle behaves like this:

1. pinch begins
2. nearest artifact is resolved once
3. locked artifact is frozen for this cycle
4. pinch spread may open it
5. pinch release without spread cancels the lock

The important rule is that lock acquisition happens once per pinch cycle. The system must not keep re-targeting while the user is still holding the pinch.

### Spread Open Detection

Spread-open should be based on pinch distance growth, not a pose change to open palm.

Recommended detection shape:

- capture `pinchDistance` at lock time as the baseline
- watch distance delta during the same pinch cycle
- require both:
  - distance increase above a threshold
  - change happening within a short time window or at sufficient speed

This avoids accidental opens from slow drift.

## Visual Feedback

### Floating Label

The floating label should appear adjacent to the locked artifact, not in the bottom detail panel.

Why:

- it spatially explains which artifact is currently captured
- it matches the "吸附" mental model
- it avoids confusion between passive browsing info and active lock state

The label should be lightweight:

- compact size
- translucent galaxy panel treatment
- anchored near the artifact with a small offset

### Locked Artifact

The locked artifact should visually feel held:

- slightly stronger scale than idle
- a tighter glow or halo
- a subtle pull or tension toward the pinch center when feasible without destabilizing tracking

For this step, a simple emphasis treatment is enough. Full magnetic pull animation remains out of scope for this pass.

## Technical Direction

### AppShell

`AppShell` should stop treating pinch in `browsing` as immediate open.

Instead it should:

- allow browse-phase lock acquisition
- allow open only after spread-open is detected for the locked artifact
- keep fist-close behavior for opened content

### GalaxyView

`GalaxyView` should gain local browse-lock presentation support:

- locked artifact id
- floating label data
- opened content remains driven by app state

The existing bottom detail panel can still exist as passive context, but the active lock feedback must be the floating in-stage label.

### ThreeGalaxyStage

`ThreeGalaxyStage` should support a stronger visual emphasis for the locked artifact.

This can reuse the current active artifact highlighting pathway, but it should distinguish:

- passive nearest highlight from pointing
- active locked artifact from pinch capture

### Gesture Interpretation

The implementation should track one pinch cycle with:

- pinch start time
- baseline pinch distance
- locked artifact id
- whether this cycle has already opened content

This cycle data may live in `AppShell` or a focused hook, but it should not be inferred indirectly from unrelated UI state.

## Acceptance Criteria

The behavior is correct when all of the following are true:

1. In `browsing`, a pinch near an artifact locks exactly one artifact.
2. While still pinching, the lock does not jump to a different artifact.
3. A compact floating label appears next to the locked artifact and shows title plus time.
4. Slow pinch drift does not open content.
5. A clear pinch spread during the same lock cycle opens the locked artifact.
6. Releasing pinch before spread-open cancels the lock.
7. `fist` closes the opened artifact.
8. Existing input and artifact-creation flows remain unchanged.

## Risks

### False Opens

If the spread threshold is too low, normal tracking jitter will open content unexpectedly.

Mitigation:

- require both distance delta and time-window checks
- tune thresholds with debug telemetry

### Lock Instability

If nearest-target resolution keeps updating during pinch hold, the lock will feel broken.

Mitigation:

- freeze the target for the duration of the pinch cycle

### Visual Overload

If the floating label is too large or too bright, it will compete with the opened overlay and the voice-stage composition.

Mitigation:

- keep the label compact
- use subdued glass styling rather than a full card

## Out Of Scope

This design does not include:

- using pinch to drag artifacts
- replacing the opened artifact layout
- timeline interactions
- future "thumbs up send" or deeper artifact action menus
