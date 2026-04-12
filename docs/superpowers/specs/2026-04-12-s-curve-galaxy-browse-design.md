# S-Curve Galaxy Browse Design

Date: 2026-04-12

## Context

The current galaxy browse view does not read as a continuous journey.

Today, artifact positions are effectively derived from a small grid with slight offsets. This makes entries feel scattered across a stage rather than connected along a time-shaped galaxy. Even though the three.js layer already provides glow, tails, and motion, the spatial structure still does not communicate chronological continuity.

The user wants the browse view to feel like one connected galaxy path, not a spiral and not a grid.

The approved direction is:

- a single main `S`-shaped galaxy spine
- strict chronological ordering along that `S` path
- small breathing offsets only
- more three.js atmosphere, but only as reinforcement of the path

## Goal

Replace the current browse-stage artifact layout with a single `S`-curve chronology so the user can visually read their diary as one continuous galaxy journey.

This means:

- artifacts are laid out along one shared `S` curve
- order along the curve must strictly follow diary time
- the stage should feel alive through restrained three.js effects
- browsing, lock, open, and close interactions must continue to work on top of the new layout

## Non-Goals

This design does not include:

- spiral galaxy layout
- free-form clustered star fields
- random scatter positioning
- changing gesture mappings
- changing voice input flow
- changing artifact creation flow
- changing opened-content semantics
- adding user-facing sort toggles

## Ordering Rules

### Time Source

Artifact order must be derived from `MemoryEntry.createdAt`.

`reopenAt` remains content metadata and must not drive placement order for this feature.

### Sort Direction

Artifacts are sorted in ascending chronological order:

1. oldest entry first
2. newest entry last

This order must remain stable across renders.

### Tie Break

If two entries share the same `createdAt`, the implementation must preserve their existing relative order from the input array.

This avoids layout jumps when timestamps collide.

### Artifact Kinds

Both `diary-star` and `future-comet` stay on the same `S` spine.

Artifact kind may still affect local visuals, but it must not change chronological placement.
## Layout Model

### Single Main Spine

The browse stage is organized around one continuous `S`-curve path that crosses the stage from one side to the other.

The path must be visually legible as a single journey:

- it bends one way in the first section
- crosses through the middle
- bends the opposite way in the later section

The final result should clearly read as an `S`, not as a spiral arm, circle, zigzag, or wave train.

### Path Sampling

Layout should be generated from a pure position function driven by normalized progress `0 -> 1`.

For each sorted artifact:

- compute its normalized chronological progress along the list
- sample the `S` path at that progress
- place the artifact at that sampled base position

The path must be deterministic for the same input data.

### Breathing Offset

Artifacts may have a small breathing offset so the line feels alive instead of mechanically stamped.

This offset is constrained:

- offset stays close to the main spine
- offset is applied around the curve normal, not as free random drift
- offset magnitude must remain small enough that chronological order is visually preserved
- adjacent artifacts must still read as part of one path

The breathing offset exists to soften the geometry, not to create clusters.

### Stage Fit

The `S` spine must fit within the existing galaxy stage bounds with safe padding near the edges.

The path should use most of the available width so time progression is easy to read. Vertical amplitude should be large enough to read as `S`, but not so large that top or bottom nodes crowd the overlay edges.

## Visual Direction

### Main Read

The dominant visual message must be:

- this is one connected chronology
- each artifact is a stop on that journey

The user should be able to understand continuity before reading any label.
### Three.js Reinforcement

Three.js should reinforce the `S` spine instead of inventing a different structure.

Approved effect directions:

- a soft `S`-aligned dust band behind the entries
- subtle moving particles flowing along the path direction
- restrained connective light energy between nearby chronological neighbors
- local path brightening around the active or locked artifact
- gentle breathing or pulse on individual artifacts

### Effect Limits

Effects must remain subordinate to browse readability.

The implementation must not:

- drown artifact positions in heavy bloom
- obscure click or gesture targets
- create a second competing path shape
- make the stage look like a random starfield again

## Interaction Invariants

The new layout changes spatial structure, not browse semantics.

The following behaviors must remain intact:

- pointing still highlights the nearest artifact
- pinch still locks the current browse target
- spread-open during the same pinch cycle still opens the locked artifact
- fist still closes opened content
- locked floating label still appears beside the locked artifact

All hit targets and overlay labels must continue to align with the actual artifact positions produced by the new `S` layout.

## Technical Direction

### Layout Boundary

`client/src/features/galaxy/layout.ts` should become the source of truth for chronological ordering and `S`-curve placement.

It should own:

- chronological sorting by `createdAt`
- deterministic `S`-curve sampling
- any small per-node breathing offset parameters needed by the view or stage

This logic should stay pure and testable.
### View Boundary

`client/src/features/galaxy/GalaxyView.tsx` should continue to treat layout output as already resolved stage coordinates.

It should:

- render hit targets at the new positions
- keep locked labels anchored to those positions
- preserve opened-state and browsing overlays

`GalaxyView` should not invent a second placement algorithm.

### Three.js Boundary

`client/src/features/galaxy/ThreeGalaxyStage.tsx` should consume the resolved artifact positions and render path-oriented atmosphere around them.

It may add:

- background dust aligned to the `S` spine
- path-following particles
- local highlight energy around active and locked artifacts

It must not become the source of truth for artifact layout ordering.

## Testing

### Layout Tests

The most important automated coverage is in layout tests.

Tests must verify:

- entries are sorted by `createdAt` ascending before placement
- ties preserve input order
- sampled positions progress along one deterministic `S` path
- breathing offsets stay within a bounded tolerance and do not invert neighboring order

### Regression Tests

Existing browse interaction tests must continue to pass after the layout change, especially:

- nearest-artifact highlighting
- pinch lock behavior
- spread-open behavior
- locked label rendering
### Build Verification

Production build must continue to pass after the three.js stage changes.

## Acceptance Criteria

- Browseable artifacts no longer appear as a grid.
- The stage clearly reads as one continuous `S`-shaped galaxy journey.
- Artifact order along the path strictly follows `createdAt` from oldest to newest.
- Small breathing offsets add life without breaking the perceived chronology.
- three.js effects strengthen the path feeling without reducing readability.
- Existing browse, lock, open, and close interactions continue to work correctly.


