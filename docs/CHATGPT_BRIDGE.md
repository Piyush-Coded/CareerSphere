# CareerSphere ChatGPT Bridge (Brave + browse tool) — VERIFIED

## Purpose
Human-gated/authorized workflow to send `docs/AI_HANDOFF.md` reports to the existing ChatGPT review conversation in Brave and capture the actual reviewer decision. This bridge is **not** approval; only an explicit decision in the actual ChatGPT conversation is approval.

## Verified status (2026-12-15)
- **End-to-end cycle VERIFIED** on target conversation.
- Verified methods: `browse.status`, `browse.tabs`, `browse.navigate`, `browse.eval`, `browse.fill`, `browse.press`, `browse.wait_for`.
- Delivery evidence: sent Phase 7 packet appeared in conversation (`sentCountInMain=1`), composer cleared after send, no stop-generating state, assistant response completed and captured.
- Response saved verbatim: `docs/review-packets/phase7-chatgpt-response.txt`; decision recorded in `docs/AI_HANDOFF.md`.

## Safety rules (hard)
- Never fabricate ChatGPT responses or decisions.
- Never treat any other AI/model output as ChatGPT approval.
- Routine project review messages are authorized by project owner (no per-message confirmation required) **only** when target tab URL/title is verified.
- Never bypass login/CAPTCHA/security controls.
- Never extract cookies, tokens, passwords, or session databases.
- Never send secrets/tokens/credentials/unrelated info.
- Never implement a task unless actual ChatGPT response explicitly states `APPROVE`/`MODIFY`/`REJECT`/`INVESTIGATE` (and conditions satisfied).
- On ambiguity, missing decision, or capture uncertainty: STOP and use manual handoff.
- CareerSphere remains feature-frozen RC1.

## Target conversation
- Expected URL: `https://chatgpt.com/c/6b1bdbce-c0bc-83e8-9954-76882eff41b9`
- Expected title contains: `Review CareerSphere Backend`
- Confirm via `browse.status` + `browse.tabs`/`browse.eval(location.href/title)` before any action.

## Verified send/capture method (Brave + browse)
1. **Verify target**: `browse.status()` connected; `browse.tabs()`/navigate to exact URL; confirm `location.href` + `document.title`.
2. **Prepare message**: read `docs/AI_HANDOFF.md`; generate packet via `scripts/prepare_chatgpt_handoff.ps1` (or use focused report). No secrets.
3. **Clear composer safely**: focus `[contenteditable="true"][data-virtualkeyboard="true"]` (ChatGPT may render multiple contenteditables; use this specific selector). Select-all/delete only when content is known stale/unsent.
4. **Fill message**: `browse.fill({tab, selector:'[contenteditable="true"][data-virtualkeyboard="true"]', value: <message>})`. Verify composer text length/head.
5. **Send**: click visible enabled `button[aria-label="Send"]` (`browse.eval` click). Confirm send button existed.
6. **Verify delivery**: wait; confirm sent text appears in `main.innerText` (count >=1), composer empty, no Stop button. If not confirmed, do not retry blindly.
7. **Capture response**: wait until no stop-generating button; extract response from `main.innerText` after sent message block; save verbatim to `docs/review-packets/*-response.txt`.
8. **Record decision**: append verbatim response + evidence + extracted decision/conditions to `docs/AI_HANDOFF.md` (and use `scripts/record_chatgpt_decision.ps1` for manual fallback).
9. **Act** only on explicit decision.

## Known reliability limits
- ChatGPT DOM changes frequently; selectors may drift (especially send button / message containers).
- Multiple `[contenteditable]` nodes exist; wrong selector can fill a non-composer field.
- Clipboard paste can concatenate stale content in this UI; prefer `browse.fill` over Control+V.
- `main.innerText` extraction is workable but coarse; message-role selectors were not present in this DOM snapshot.
- Login/CAPTCHA/session expiry requires manual user intervention.
- Bridge is synchronous/operator-session dependent (requires Brave+OpenCode running).

## Failure fallback (manual)
- Copy packet to user; user pastes into ChatGPT; user pastes response back. Record as manual paste with verbatim response.
