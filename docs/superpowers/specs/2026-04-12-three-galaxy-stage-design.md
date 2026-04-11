# Three Galaxy Stage Design

Date: 2026-04-12
Status: Approved in chat, written for implementation handoff
Theme fit: Move galaxy artifacts into three.js and establish physical hand-to-star interaction grammar

## 1) Product Goal

The galaxy should no longer feel like a flat overlay with separate hand particles.
The stars and comets themselves should become part of the same three.js world as the gesture particles.

This step has one core objective:

1. Move galaxy artifact rendering from SVG into three.js.
2. Make single-finger interaction feel like repulsion and grazing, not attraction.
3. Preserve space for future pinch-based attraction and locking without implementing the full grab animation yet.

Core interaction correction:

- `pointing` means repel / graze nearby stars.
- `pinch` will later mean attract / lock, but in this step only its rendering interfaces should be prepared.

## 2) Scope

### In scope for this step

1. Migrate diary stars into three.js sprite-based rendering.
2. Migrate future comets into three.js sprite-plus-tail rendering.
3. Keep gesture fingertip particles in the same three.js scene.
4. Add single-finger repulsion behavior for the nearest artifact.
5. Keep all existing React overlays functional:
   - camera layer
   - floating transcript text
   - artifact selection UI
   - opened artifact overlay
6. Preserve existing stage state flow and data shape.

### Out of scope for this step

1. Full pinch-based grab animation.
2. Pulling a star physically toward the hand.
3. three.js-based artifact open/explode transitions.
4. Complex shader pipelines or post-processing effects.
5. Reworking the current state machine semantics.

Reason:
This step should deliver the correct rendering foundation and the correct single-finger physical language without reopening the whole interaction stack at once.

## 3) Interaction Grammar

### Single-finger pointing

Pointing is not selection and not attraction.
It should behave like a grazing force field.

Expected feel:

1. The nearest artifact is pushed slightly away from the fingertip.
2. It brightens briefly or emits a stronger glow.
3. A small trail, shimmer, or displacement suggests the hand disturbed the starfield.
4. When the finger leaves, the artifact eases back to its base position.

Design intent:
The user is not grabbing the star yet.
The user is brushing through the galaxy and making it react.

### Pinch

Pinch remains the semantic entry for attraction and locking, but this step only needs to preserve the interface boundary so the next implementation step can build on the same three.js artifact objects.

That means:

1. Artifact objects should be individually addressable in the three scene.
2. Artifact render state should be able to support a future `locked` or `attracted` mode.
3. No full pinch-physics behavior is required yet.

## 4) Architecture

### `GalaxyView.tsx`

`GalaxyView` remains the React composition shell.
It should still own:

1. Camera background and tint.
2. Voice badge and current listening status.
3. Floating draft text.
4. Side-by-side target selection UI.
5. Opened artifact overlay and textual metadata.

It should no longer be the main renderer of artifact bodies.
The current SVG artifact layer should either be removed or reduced to a temporary fallback if absolutely necessary.

### `ThreeGalaxyStage.tsx`

`ThreeGalaxyStage` becomes the actual galaxy artifact renderer.
It should render in one scene:

1. Gesture fingertip particles and trails.
2. Diary stars.
3. Future comets and their tails.

It should also manage lightweight artifact animation state such as:

1. Base position.
2. Highlight glow.
3. Repulsion offset caused by pointing.
4. Return-to-rest easing.

The key rule:
hands and stars must live in the same coordinate system.

### `layout.ts`

`layout.ts` remains the deterministic layout mapper.
It should continue to provide artifact nodes with:

1. `id`
2. `kind`
3. `x`
4. `y`
5. `color`
6. `title`
7. `futureMessage`
8. `rawTranscript`

This file remains data-focused, not render-focused.

## 5) Rendering Design

### Diary Star

Diary stars should feel stable and retained.

Recommended rendering shape:

1. One bright sprite core.
2. One softer halo sprite.
3. Low-amplitude pulse or shimmer.
4. Minimal movement when idle.

Visual intent:
The artifact is fixed in the galaxy and emotionally stored.

### Future Comet

Future comets should feel directional and slightly less anchored.

Recommended rendering shape:

1. One brighter head sprite.
2. A short tail composed of faded sprites or line-like trail objects.
3. Slight directional bias in the glow.

Visual intent:
The artifact is moving forward in time, not parked in place.

### Repulsion feedback

Single-finger grazing should affect both stars and comets, but lightly.

Recommended behavior:

1. Compute nearest artifact to fingertip.
2. If within threshold, apply a small offset away from the fingertip.
3. Increase glow and trail intensity briefly.
4. Interpolate back to the base position when the finger moves away.

This must feel airy and magical, not like rigid physics.

## 6) Motion Principles

This step should not overload the screen with motion.

Use these rules:

1. Idle motion should be subtle.
2. Interaction motion should be brief and directional.
3. Return-to-rest should be smooth, not snapping.
4. Comets can be slightly more animated than stars.

Priority:
`legibility > magical feel > technical complexity`

## 7) Integration Rules

1. Existing selection UI and opened overlays stay in React.
2. Existing stage state machine remains the source of truth.
3. three.js rendering reads stage state and artifact data, but does not become the new application state manager.
4. Artifact metadata display in React must continue to match the currently highlighted artifact.

## 8) Acceptance Criteria

This design is implementation-ready when all are true:

1. Galaxy artifact bodies are rendered by three.js instead of the current SVG star layer.
2. Diary stars and future comets are visually distinct at a glance.
3. Single-finger pointing causes a visible repulsion/grazing effect on the nearest artifact.
4. Artifacts return smoothly to their base positions after the finger leaves.
5. Camera layer, draft text, selection UI, and opened overlay still render correctly above or around the three scene.
6. Existing single-stage flow continues to work.
7. Relevant tests and production build continue to pass.

## 9) Implementation Priority

Build in this order:

1. Replace artifact SVG rendering with three.js artifact objects.
2. Preserve current visual overlays and state hookups.
3. Add nearest-artifact detection in the three scene using existing pointing telemetry.
4. Add light repulsion offsets and glow changes.
5. Tune star versus comet visual distinction.

Priority rule:
`shared coordinate system > correct physical language > visual polish`
