# Time Capsule Galaxy Demo Runbook

Related docs:

- [Configuration](../docs/configuration.md)
- [Tutorial](../docs/tutorial.md)

## Local setup

1. `cd client`
2. `npm install`
3. `npm run dev -- --host 0.0.0.0 --port 4173`

Keep dev server running while testing or iterating on UI.

## Mock-safe mode

Use seeded memories for faster demos:

```
VITE_MOCK_MODE=true npm run dev -- --host 0.0.0.0 --port 4173
```

This mode preloads two galaxy stars, so you can jump straight to the visualization without recording a new entry.

## 3-minute script

1. Open http://127.0.0.1:4173 and speak or type a brief memory into the "Daily memory" text area.
2. Tap **Continue** to advance to the refine view.
3. Pick "Open in 30 days" (or another preset) and press **Seal Today** (or trigger the `G` gesture).
4. Wait for the galaxy screen to render a new star and click it to show the detail card.
5. Mention the future message and the configured reopen date as part of the pitch.

## Fallback script

- Voice input fails: paste a transcript, keep the summary text, and proceed with Continue.
- Extraction service times out: reload the refine screen to regenerate data or rely on the built-in fallback copy (`Untitled Memory / mixed / Future you...`).
- Gesture fails: use the **Seal Today** button, which sets `sealedByGesture` to false but still marks the entry as sealed.
