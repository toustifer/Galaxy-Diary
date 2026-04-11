# Galaxy Demo Navigation Design

Date: 2026-04-11
Status: Approved in chat, written for implementation handoff
Theme fit: Single-stage galaxy diary experience with gesture-driven writing and browsing

## 1) Product Definition

This project is not a multi-tool platform.
It is a single-theme experience centered on two memory artifacts:

1. Daily diary entries become static stars.
2. Letters to the future become moving comets.

Core promise:
"Turn today's words into stars, and send words for the future as comets."

Supporting presentation line:
"回头望，这些都是你一步一步积攒的星星，组成了星河；我们放下给未来的星星，约定好在未来相遇。"

## 2) Scope

### In scope for this version

1. One persistent galaxy stage as the only main screen.
2. Voice or text input on top of the galaxy stage.
3. Gesture-driven start and stop for input.
4. A post-input choice between `diary-star` and `future-comet`.
5. Gesture-driven confirmation of the selected target.
6. Conversion animation from floating text into a star or comet.
7. Browsing existing stars and comets on the same stage.
8. Opening and closing a selected memory artifact.

### Out of scope for this version

1. Search, biometric detection, abstract goals, or any other project modules.
2. Automatic semantic classification between diary and future letter.
3. Advanced continuous gesture grammar.
4. Gesture-driven precise date or schedule picking.
5. Complex settings workflows or extra sub-pages.
6. Heavy visual effects that destabilize the main demo flow.

Reason:
The demo must stay coherent, visually legible, and stable under live interaction.

## 3) Information Architecture

The product should be experienced as one stage, not multiple disconnected pages.

### A. Galaxy Main Stage

The galaxy stage is always visible and carries:

1. Galaxy background and timeline atmosphere.
2. Static stars for diary entries.
3. Moving comets for future letters.
4. Live camera/self-view presence.
5. Hand gesture feedback.
6. Floating text generated during input.

### B. Write Flow

The write flow is a state of the same stage, not a separate page.

Sequence:

1. User starts input.
2. Spoken or typed words appear as floating captions inside the galaxy.
3. After input ends, two targets appear side by side:
   - Left: `Diary Star`
   - Right: `Future Comet`
4. User approaches a target with gesture selection.
5. User confirms the target.
6. The words collapse into the selected artifact.

### C. Browse Flow

The browse flow also stays inside the same stage.

Sequence:

1. User points at a nearby star or comet.
2. The nearest artifact becomes magnetically highlighted.
3. User opens the selected artifact.
4. Content expands on top of the stage.
5. User closes it and returns to browsing.

## 4) Interaction Model

### Core principle

Each gesture must have one clear purpose.
Do not overload one gesture with multiple meanings.

### Gesture mapping

1. `Phone hand`
- Purpose: start or stop input.
- Meaning: "I am speaking now."

2. `Pinch`
- Purpose: select or approach a target.
- During type selection, the hand position determines whether the user is moving toward the left diary star or the right future comet.
- During browsing, pinch opens the currently highlighted artifact.

3. `Thumbs-up`
- Purpose: confirm the current selection.
- This is the only primary confirmation gesture.

4. `Pointing index finger`
- Purpose: browse and magnetically highlight the nearest star or comet.
- This is only for exploration, not submission.

5. `Fist`
- Purpose: close the currently opened artifact and return to the stage.

### Explicit exclusions

`Open palm` may still exist as a debug-only display gesture, but it should not be part of the main interaction grammar for this version.

Reason:
It previously conflicted with voice-control expectations and does not provide enough semantic clarity in the primary flow.

## 5) Stage States

The stage should operate as a small, explicit state machine.

### 1. Idle

- Galaxy is visible and alive.
- Camera/self-view is visible.
- Stars and comets are visible.
- Allowed gestures: phone hand, pointing.

### 2. Input Listening

- User has started voice input, or text input is active.
- A lightweight status appears: `正在聆听，请开始说话`.
- Incoming text floats into the galaxy instead of occupying a traditional input box.
- Background stars can dim slightly to give focus to current text.
- Allowed gesture: phone hand to end input.

### 3. Type Selection

- Current floating text stays visible near center stage.
- Two targets appear side by side:
  - Left: diary star
  - Right: future comet
- A lightweight prompt appears:
  `捏合靠近目标，点赞确认`

### 4. Target Preview

- User pinches and moves toward a target.
- The nearer target grows, brightens, and becomes more legible.
- The other target recedes slightly.
- This is a preview state only; no submission has happened yet.

### 5. Transforming

- Triggered after thumbs-up confirmation.
- User input is temporarily locked.
- Floating text collapses toward the chosen target.
- Result:
  - `diary-star`: becomes a stable star in the galaxy.
  - `future-comet`: becomes a bright particle with a tail and joins a comet path.

### 6. Browsing

- User explores the stage.
- Pointing highlights the nearest artifact and reveals lightweight metadata such as title, time, and type.
- Pinch opens the currently highlighted artifact.

### 7. Opened

- The selected artifact expands into readable content on top of the stage.
- The stage remains visually present underneath.
- Allowed gesture: fist to close and return to browsing.

## 6) Visual Behavior

### Writing

1. Text appears as floating subtitles inside the galaxy container.
2. Text should feel spatial and ambient, not boxed into a traditional form control.
3. The stage should visibly indicate active listening while input is ongoing.

### Type selection targets

1. Targets appear side by side, not as conventional cards.
2. Left target visually communicates stability and memory retention.
3. Right target visually communicates motion and future direction.
4. Selection feedback comes from proximity, glow, scale, and particle intensity.

### Conversion

1. After confirmation, text converges inward.
2. Diary conversion ends in a fixed star placed in the galaxy.
3. Future-letter conversion ends in a comet launch with visible trail.

### Browsing

1. Pointing should attract the nearest relevant object.
2. Highlighting must make it obvious which object is currently selected.
3. Expanded content should feel like a galaxy-native reveal, not a page navigation.

## 7) Demo Narrative

The demo should be presented in four short chapters.

### Chapter 1: The galaxy already exists

Show the stage before any new input.

Suggested line:
"回头望，这些都是你一步一步积攒的星星，组成了星河。静止的，是你留下的日记；划过的，是写给未来的信。"

### Chapter 2: Write a diary

1. Start input with the phone-hand gesture.
2. Speak a short memory.
3. Let words float into the galaxy.
4. End input.
5. Pinch toward the left diary star.
6. Confirm with thumbs-up.
7. Show the text collapsing into a new static star.

Suggested line:
"我把今天留下来，它就会变成银河里的一颗星。"

### Chapter 3: Write a letter to the future

1. Start input again.
2. Speak a short message to the future self.
3. End input.
4. Pinch toward the right future comet.
5. Confirm with thumbs-up.
6. Show the text collapsing, then launching as a comet.

Suggested line:
"我们放下给未来的星星，约定好在未来相遇。"

### Chapter 4: Open a memory

1. Point at an existing star or comet.
2. Show magnetic highlight.
3. Pinch to open the selected artifact.
4. Reveal content on top of the stage.
5. Close it with a fist.

Purpose:
Prove that the experience is not only generation, but also revisiting and reunion.

## 8) Technical Boundaries

### Domain objects

This version only needs two first-class artifact types:

1. `diary-star`
2. `future-comet`

### Input architecture

1. Gesture recognition and voice recognition must remain decoupled.
2. They should communicate only through explicit events or state transitions.
3. No direct cross-control hidden inside lower-level modules.

### Fallbacks

1. If voice input is unstable, typed input remains available.
2. Typed content should still enter the same floating-text stage flow.
3. If a gesture is unstable, a debug-safe click/button fallback is acceptable during development.
4. If a visual effect is unstable, preserve the simpler but readable sequence:
   - target highlight
   - confirmation
   - text collapse
   - star/comet result

## 9) Acceptance Criteria

The design is implementation-ready when all of the following are true:

1. The product reads as one coherent stage instead of separate utility screens.
2. Users can always see themselves during the main experience.
3. Input can start and stop reliably.
4. Floating text appears during writing.
5. The left and right target selection can be clearly previewed.
6. Thumbs-up confirmation produces the correct artifact type.
7. Diary content becomes a static star.
8. Future-letter content becomes a comet.
9. Pointing can highlight a nearby artifact.
10. Opened content can be closed and return to the stage.
11. Gesture logic and voice logic do not interfere with each other.

## 10) Implementation Priority

Build in this order:

1. Unify the experience around one persistent galaxy stage.
2. Keep camera/self-view visible across the main flow.
3. Implement input-state handling and floating text.
4. Implement the side-by-side target selection.
5. Implement thumbs-up confirmation and transform animation hooks.
6. Map resulting artifacts to star or comet rendering.
7. Implement pointing highlight and artifact open/close.

Priority rule:
`state clarity > interaction reliability > visual polish`
