# Gesture Voice Decoupling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the diary creation experience into one unified page while making gesture recognition and voice recognition independently testable.

**Architecture:** Keep the current visual language and most feature files, but simplify the voice feature to microphone and text responsibilities only, add a gesture-only presentation component, and change the app shell from multi-screen orchestration to a single-page composition plus the existing seal step. The gesture and voice features remain visually co-located but stop controlling each other.

**Tech Stack:** React, TypeScript, Vite, Vitest, MediaPipe Tasks Vision, browser SpeechRecognition, browser getUserMedia

---

### Task 1: Simplify The Voice Feature Boundary

**Files:**
- Modify: `client/src/features/record/RecordView.tsx`
- Test: `client/src/features/record/RecordView.test.tsx`

- [ ] **Step 1: Update the voice component tests to remove gesture expectations and assert voice-only diagnostics**
- [ ] **Step 2: Run the record view tests to capture current failures**
- [ ] **Step 3: Remove camera and gesture logic from the record view**
- [ ] **Step 4: Run the record view tests again**

### Task 2: Add A Gesture-Only Presentation Component

**Files:**
- Create: `client/src/features/seal/GestureShowcase.tsx`
- Test: `client/src/features/seal/SealGesture.test.tsx`

- [ ] **Step 1: Update gesture-related tests to target standalone gesture presentation behavior**
- [ ] **Step 2: Run the gesture tests to capture current failures**
- [ ] **Step 3: Create a gesture showcase component using existing shared gesture infrastructure**
- [ ] **Step 4: Run the gesture tests again**

### Task 3: Convert The App Shell To Single-Page Composition

**Files:**
- Modify: `client/src/app/AppShell.tsx`
- Modify: `client/src/app/AppShell.test.tsx`
- Modify: `client/src/styles/app.css`

- [ ] **Step 1: Update app shell tests to assert unified composition instead of gesture-driven record navigation**
- [ ] **Step 2: Run the app shell tests to capture current failures**
- [ ] **Step 3: Refactor the app shell into unified composition**
- [ ] **Step 4: Run the app shell tests again**

### Task 4: Run Regression Verification

**Files:**
- Test: `client/src/features/record/RecordView.test.tsx`
- Test: `client/src/features/seal/SealGesture.test.tsx`
- Test: `client/src/app/AppShell.test.tsx`

- [ ] **Step 1: Run focused regression tests**
- [ ] **Step 2: Run the broader frontend test suite if the focused tests pass**
