# Gesture Voice Decoupling Design

## Goal

Keep the diary creation experience as a single unified page while decoupling gesture recognition and voice recognition into two independently testable runtime paths.

The first stage does not try to preserve cross-feature automation. It deliberately removes gesture-to-voice triggering so camera work and microphone work can be tested in isolation and reconnected later through explicit page-level integration.

## Current Problems

- The current app treats diary creation as a multi-screen flow, which makes the main experience feel more fragmented than intended.
- Camera access is shared across multiple gesture entry points and background preview code, so gesture-related debugging can affect other gesture consumers.
- The record view mixes text entry, speech recognition, microphone diagnostics, gesture diagnostics, and gesture-driven stop behavior in one component.
- Gesture status currently updates page state that also frames voice behavior, which makes it harder to reason about failures during testing.

## Product Direction

The UI remains a single integrated diary and star-creation page.

The implementation is split into two independent capabilities:

- Voice input capability: text entry, speech recognition, microphone permission and diagnostics.
- Gesture capability: camera preview, gesture engine status, recognition result display, and debug output.

These capabilities may appear in one visual composition, but they must not directly control each other during this stage.

## Recommended Approach

Use a soft decoupling approach.

This means keeping most of the current feature code and visual language, but removing cross-feature runtime coupling:

- Keep the existing voice input component, but reduce it to text and voice responsibilities only.
- Introduce a dedicated gesture presentation component for camera preview and gesture recognition feedback.
- Change the app shell from a page-to-page orchestration model into a single-page composition model.

This approach is recommended because it lowers risk, preserves momentum, and creates a clean base for later reintegration without requiring a broad rename or large-scale file move right now.

## Architecture

### Single-Page Composition

The app shell should present one primary creation page instead of routing the user through distinct record and gesture-driven entry states.

That page should visually feel unified, but internally compose:

- a voice and text input section
- a gesture recognition and debug section
- the existing downstream sealing flow after text submission

The page shell owns layout and any future orchestration, but it should not embed low-level camera or microphone logic itself.

### Voice Input Boundary

The voice input component is responsible for:

- diary text input
- start and stop speech recognition
- microphone permission display
- speech diagnostics and speech test results

It must not:

- acquire camera access
- run gesture tests
- arm or detect gesture-based stop behavior
- react to gesture state coming from the page shell

### Gesture Boundary

The gesture component is responsible for:

- camera preview
- gesture engine lifecycle
- gesture status display
- telemetry and debug presentation

It must not:

- start voice recognition
- stop voice recognition
- navigate the page into a voice-specific mode
- mutate voice-specific state

### Integration Boundary

There is no direct gesture-to-voice automation in this stage.

The only allowed integration between the two capabilities is shared visual placement in the page shell. If future integration is reintroduced, it should happen through explicit page-level events rather than by having one feature directly manipulate the other's internal state.

## Component Plan

### Voice Area

Retain the current record feature as the voice and text entry module, but simplify it:

- remove gesture entry copy
- remove gesture confirmation overlay
- remove gesture test controls
- remove stop-gesture controls and camera usage
- keep speech recognition status and microphone test support

The component can keep its current filename for now to minimize churn, even if the name is not yet ideal.

### Gesture Area

Create a separate gesture-focused component that reuses the existing gesture engine and debug telemetry infrastructure.

This component should show:

- gesture readiness state
- latest telemetry summary
- debug affordance or always-visible diagnostic content appropriate for current styling

It should be independently testable without any dependency on the voice component.

### App Shell

The app shell should stop using gesture recognition as an entry mechanism into a separate record screen.

Instead, it should:

- render one unified creation experience
- host both the voice area and gesture area together
- keep log panels and tutorial tooling if they still provide value
- preserve transcript submission into the existing seal flow

## Error Handling

- If microphone APIs are unavailable or denied, the voice area should degrade to manual text entry plus clear status messaging.
- If camera or gesture model startup fails, the gesture area should show failure state without affecting the voice area.
- A failure in either capability must not disable the other capability.

## Testing Strategy

Focus on regression coverage around decoupling:

- voice area renders and functions without any camera access path
- gesture area renders and functions without any voice side effects
- app shell no longer transitions into a gesture-driven record-entry mode
- transcript submission still reaches the existing seal flow

Manual verification should include:

- speech recognition start and stop
- microphone test behavior
- camera permission and gesture status behavior
- simultaneous presence of both areas on the unified page

## Non-Goals

- Reintroducing gesture-to-voice automation
- Renaming all historical files and state variables
- Redesigning the full visual system
- Refactoring the seal flow unless required by the new single-page composition

## Success Criteria

- The app presents a single diary and star-creation page.
- Voice features can be tested without camera activity inside the voice component.
- Gesture features can be tested without changing voice state or page flow.
- Existing diary submission into the seal flow still works.
