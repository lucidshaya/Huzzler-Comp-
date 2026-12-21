# Voice calls with AI teammates — 21 Dec 2026

Deployed to production. 95 backend tests (5 on token charging), type checks and the frontend build pass.
A full call was run in Chrome with the real Kokoro voice, a simulated microphone and sample replies.
Not tested: a real microphone, the live AI's replies, and how the voices sound to a person.

## What it does
- **Call** buttons sit next to each AI teammate in Chat & squad, and on the "working on it" card.
- The learner talks or types. The AI answers out loud, with live captions, mute, "Let me speak" and End call.
- The AI knows its own work, the learner's tasks, the project and past meeting decisions.
- The call's text goes to the squad's meeting notes, unless the learner unticks it. The sound is never stored.

## Price
- 5 free minutes a week (from Monday), then 2 tokens a minute, up to 15 minutes a call.
- Only charged when the AI answers. Ends by itself after 90 quiet seconds or when tokens run out.
- The per-minute price can be changed in Admin → Tokens after the first person opens a call screen. The free minutes and limit are in `backend/src/domain/calls.ts`.

## Voices (both free)
- **Natural (Kokoro):** laptops whose graphics chip the browser can use. 163 MB, downloaded once. A different voice per role.
- **Basic:** the device's own voice, for phones and other computers.
- Measured on this Mac: about 0.2 seconds of work per second of speech on the graphics chip, 1.8 without it (too slow to use).
- The compact Kokoro model broke on 1 of 16 test sentences. Every sentence is now checked and redone if broken.

## To know
- Kokoro is Apache-2.0, but its browser package includes eSpeak NG, which is GPL-3.0. Add this to the lawyer's list.
- The model is downloaded from Hugging Face, not from huzzler.tech.
