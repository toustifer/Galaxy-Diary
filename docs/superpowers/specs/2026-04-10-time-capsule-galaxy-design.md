# Time Capsule Galaxy - Hackathon Design

Date: 2026-04-10
Status: Approved by user in chat, written for implementation handoff
Theme fit: "Digital Time Capsule" with emotional storytelling and low-cost workflow

## 1) Product Positioning

Time Capsule Galaxy is not a generic journaling agent.
It is an emotional memory workflow:

1. User speaks a short daily note (20-30 seconds).
2. User performs one "seal today" gesture.
3. System turns the day into one star in a personal galaxy.
4. User sets when this memory should reappear in the future.

Core promise:
"Lobster does not just record your day; it delivers your day to your future self."

## 2) Audience and Scenario

Primary audience:
- Busy knowledge workers with fragmented daily life and low energy for manual journaling.

Primary demo scenario:
- End of day, user quickly records one moment.
- AI extracts title + emotion + one sentence to future self.
- Gesture seals the memory.
- A new star appears in galaxy timeline.
- User chooses reopen time (for example: 30 days later, same date next year).

## 3) Scope (Strict for Hackathon)

### In scope (must build)

1. Voice note capture (or simulated transcription for demo reliability).
2. Structured AI extraction:
- `memory_title`
- `emotion_tag`
- `future_message`
3. Single gesture interaction to confirm sealing.
4. Galaxy visualization with one star per entry.
5. Capsule reopen-time configuration.
6. Entry detail view and timeline playback.

### Out of scope (must cut)

1. Health monitoring and biometric integrations.
2. Project progress heartbeat dashboards.
3. Multi-goal productivity management.
4. Complex scheduler and enterprise collaboration.
5. Multi-gesture grammar or advanced gesture language.

Reason:
Maintain one emotional narrative and ship a polished demo under hackathon constraints.

## 4) Demo Narrative (3 minutes)

1. Problem statement (20-30s):
"Life is fragmented, many meaningful moments disappear because writing is expensive."

2. Input moment (40-50s):
User speaks one short daily memory.

3. Ritual moment (20-30s):
User performs one gesture to "seal today."

4. Transformation moment (40-50s):
System shows generated title, emotion, and future-self sentence.

5. Galaxy reveal (40-50s):
Entry becomes a star; user opens one earlier star to show continuity.

6. Close (20s):
"We are not optimizing note-taking, we are preserving emotional value with near-zero effort."

## 5) Experience Design

### Screen A - Record

Purpose:
Low-friction capture.

Key elements:
1. Large voice record action.
2. Real-time transcript area (or simulated stream text).
3. Gesture hint: "Seal Today."

Success condition:
User can capture one memory in less than 30 seconds.

### Screen B - Refine and Seal

Purpose:
Convert raw speech into emotional artifact.

Key elements:
1. Generated memory title.
2. Generated emotion label.
3. One sentence to future self.
4. Reopen-time selector.
5. Gesture trigger and fallback button.

Success condition:
User understands what will be stored and when it will reappear.

### Screen C - Galaxy

Purpose:
Make memory continuity visible and emotionally legible.

Key elements:
1. Starfield/timeline mapping by date.
2. Color or glow encoding by emotion.
3. Click star to open entry details.
4. Optional timeline replay.

Success condition:
User immediately recognizes "my days become a visual life archive."

## 6) System Architecture (Low-cost)

Frontend:
- Web app (single-page demo) focusing on visual quality and smooth transitions.

Service layer:
- One lightweight API endpoint for extraction (can be local mock in demo mode).

AI prompt contract:
Input: free-form transcript text.
Output JSON:
```json
{
  "memory_title": "string",
  "emotion_tag": "string",
  "future_message": "string"
}
```

Data model (minimal):
```json
{
  "id": "uuid",
  "created_at": "datetime",
  "raw_transcript": "string",
  "memory_title": "string",
  "emotion_tag": "string",
  "future_message": "string",
  "reopen_at": "datetime",
  "sealed_by_gesture": true
}
```

Storage:
- Local JSON/SQLite for hackathon demo is acceptable.
- Simulated dataset is explicitly allowed by event rules.

## 7) Data Flow

1. Record/transcript captured.
2. Transcript sent to extraction endpoint.
3. Structured fields returned and shown for confirmation.
4. User sets `reopen_at`.
5. User seals via gesture.
6. Entry persisted.
7. Galaxy view re-renders with new star.

## 8) Error Handling and Fallbacks

1. Voice failure:
- Fallback to manual text input field.

2. AI extraction timeout:
- Fallback template:
  - Title: first 12-16 chars of transcript.
  - Emotion: "mixed"
  - Future message: fixed sentence template.

3. Gesture recognition instability:
- Keep one-click button fallback (`Seal Today`).

4. Visualization performance issues:
- Degrade from heavy 3D to lightweight 2D/2.5D star map.

Demo rule:
Never block the narrative because one subsystem is unstable.

## 9) Evaluation Criteria Alignment

Matches event expectations:
1. Emotionalized interaction:
- Ritual gesture + future-self message.
2. Story-driven visualization:
- Daily stars forming personal galaxy.
3. Shareability:
- Star card screenshot potential for social spread.
4. Low-cost workflow:
- Minimal inputs, lightweight architecture, mock-friendly demo.

## 10) Build Priority (Execution Order)

1. Galaxy visual skeleton and transitions.
2. Record -> extract -> confirm flow.
3. Reopen-time configuration.
4. Gesture trigger + fallback button.
5. Detail view and replay polish.

Priority principle:
`visual clarity > narrative coherence > interaction novelty > technical depth`

## 11) Acceptance Criteria

Design is considered implementation-ready when all are true:
1. End-to-end happy path can be demoed in under 3 minutes.
2. One new entry can reliably appear as a star after sealing.
3. Every entry includes title, emotion, and future-self message.
4. Reopen time is configurable and persisted.
5. At least one fallback exists for voice, AI, and gesture steps.
6. No out-of-scope feature is required for the core demo.

## 12) Risks and Mitigations

Risk: Scope creep from extra assistant features.
Mitigation: Hard out-of-scope list above, no additions before MVP demo lock.

Risk: Team over-invests in backend depth.
Mitigation: Keep extraction contract simple and stable; prioritize visual storytelling.

Risk: Demo instability.
Mitigation: Prepare seeded entries and mock mode toggle for offline-safe run.
