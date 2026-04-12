# Hand Pose Label Design

Date: 2026-04-12

## Goal

Add a minimal debug-only hand pose label to the main diary page so the user can verify which gesture the system currently recognizes without opening a separate debug panel.

This label is not part of the product UI. It exists only to support local gesture tuning and live testing.

## User Intent

The user wants the recognized gesture type to be visible beside their hand while testing. The label should:

- follow the hand in real time
- appear near the palm centroid
- stay lightweight and unobtrusive
- avoid changing any existing gesture behavior

The user approved the smallest version:

- single floating label
- content format: `中文手势名 · tracking`

## Scope

In scope:

- render one floating debug label in the main galaxy stage overlay
- anchor the label near the current palm centroid
- show the current recognized gesture name in Chinese
- show a simple status suffix
- hide the label when no hand is detected

Out of scope:

- adding confidence scores
- exposing pinch distance or other telemetry values
- rendering the label inside the Three.js scene
- changing gesture classification thresholds
- changing any gesture-to-action mapping

## UX Behavior

### Placement

The label is rendered in the existing React/CSS overlay layer, not inside Three.js.

It should be positioned slightly above and to the right of the palm centroid so it does not sit directly on top of the hand skeleton.

### Content

The label shows:

- `捏合 · tracking`
- `单指指向 · tracking`
- `打电话 · tracking`
- `竖起拇指 · tracking`
- `张开手掌 · tracking`
- `握拳 · tracking`
- `V 手势 · tracking`
- `未知 · detecting`

Rules:

- if a hand is present and a known pose is classified, use the Chinese pose name plus `tracking`
- if a hand is present but the pose is not mapped to a known label, show `未知 · detecting`
- if no hand is present, render nothing

### Motion

The label follows the palm centroid every frame update that already drives the hand overlay.

No extra entrance animation is required. Motion should be smooth because it reuses the current telemetry stream.

## Technical Design

### Data Source

Use existing gesture telemetry already flowing through the app. No new detector output is required.

Needed values:

- current hand landmarks or equivalent palm centroid inputs
- current `pose`
- current hand presence state

### Rendering Layer

The label should be implemented in the same UI layer that already renders overlay elements such as locked artifact labels.

Recommended boundary:

- compute screen position from current telemetry in `GalaxyView`
- render a dedicated debug label element in `GalaxyView`
- keep `ThreeGalaxyStage` focused on particle and artifact rendering

This keeps the debug overlay separate from the Three.js scene graph and avoids introducing text rendering complexity in WebGL.

### Pose Mapping

Reuse the existing Chinese gesture naming already used by the gesture showcase/debug utilities so the wording stays consistent across the app.

### Styling

The label should look like debug HUD, not a product card:

- small size
- soft translucent dark background
- warm white text
- subtle glow
- rounded capsule or small pill
- `pointer-events: none`

The label must remain visually secondary to stars, recording state, and content overlays.

## Failure and Edge Cases

- If telemetry updates stop temporarily, the label should naturally stop moving with the last valid frame and disappear when hand presence becomes false.
- If the pose string is unrecognized, the fallback text is `未知 · detecting`.
- If centroid coordinates are missing for a frame, skip rendering for that frame rather than guessing a position.

## Testing

Manual verification is sufficient for this change:

1. show one hand in frame and confirm the label follows the palm area
2. switch between known poses and confirm the Chinese text updates
3. move the hand out of frame and confirm the label disappears
4. verify the label does not block pointer interaction or alter gesture behavior

Automated coverage can be added later if the overlay logic is extracted into a small pure mapping/helper function.

## Acceptance Criteria

- One debug label is visible near the palm centroid when a hand is detected.
- The label text uses the approved format `中文手势名 · tracking`.
- Unknown poses fall back to `未知 · detecting`.
- The label disappears when no hand is detected.
- Existing gesture interactions continue to work unchanged.
