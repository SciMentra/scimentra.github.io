# SciMentra Teacher Mentor

Teacher Mentor extends the existing QR Teacher tool. QR links, Teacher/Student selection, school sign-in, the Student tools and other Teacher tools are retained. Class, board, subject, chapter and checked subtopics come from that page.

## Teacher experience

1. Open Teacher Mentor from the existing Teacher tools. The teacher greeting and searchable subtopic selection appear directly.
2. Connect a personal Google account and Gemini key once. The connection test tries actual text generation and saves a working model/API route with the encrypted key. Metadata success alone never connects an account.
3. Select a subtopic from the searchable list and choose the explanation language using the custom dropdown. Preparation starts automatically. The class covers the subtopic without a selected minute target; preparation failures name the selected topic and offer a retry.
4. Play the natural male Gemini voice alongside the stroke-based chalkboard and cinematic subtitles. Full-screen playback controls appear on pointer/touch interaction and hide during playback. Pause, resume, drag the bottom playback bar backward or forward, repeat an explanation, show the board, choose the next subtopic, ask a written question or use the microphone. The playback bar is also available in full screen. Back closes Teacher Mentor and restores the underlying Teacher Tools page.
5. Replay saved lesson content and generated voice, download teaching notes, or record the 1920 x 1080 board plus voice to a WebM video. Video recording and saved voice are browser/device features, not cloud MP4 rendering.

The full UI is `scimentra-mentor-ui.js`. `scimentra-teacher-mentor.js` supplies prepared content and styles. All spoken teaching uses `scimentra-live-audio.js`; there is no synthetic browser-voice fallback. Teacher Mentor has no activation phrase or speech-recognition gate. Opening it does not start audio or microphone capture; the teacher selects a topic and explicitly starts playback or a voice question.

## Backend and credentials

The Worker runs from `worker.mjs`. Production retains the approved-school Firestore check for lesson generation and a separately verified personal Firebase Google identity. Credentials are stored in D1 as AES-GCM ciphertext, with independent nonces and UID-bound authenticated data. `TEACHER_KEY_ENCRYPTION` is a Worker secret. It must never be committed or replaced casually. Losing that secret requires teachers to reconnect.

Existing encrypted plain-key records remain readable. New records encrypt an envelope containing the key and its successfully tested model/API route. Keys do not enter lesson prompts, browser storage, shared cache data or API responses. Disconnect removes that teacher's saved credential; key revocation remains in Google AI Studio.

`gemini-api.mjs` supports GenerateContent structured JSON and Interactions. The connection test and actual generation share its response parser. Only configured models are tried; authentication, permission, billing and quota errors stop immediately. Transient failures have bounded delays/fallbacks. The diagnostic TDZ bug that prevented GenerateContent requests was fixed before integration.

Each lesson is generated, checked against the local data-only contract, reviewed in a second model call, and validated before caching. The generation schema uses small diagram variants to avoid combinatorial optional-coordinate branching. If reviewed content still has a display-format error, one repair is attempted within the overall 130-second generation budget; invalid content is never cached. This is automated review and does not guarantee academic correctness. Mathematics, Physics and Chemistry prompts require complete solutions, accurate units/notation and relevant diagrams. Biology prompts request image instructions instead of geometric organ imitations. No textbook-specific coverage is claimed without textbook content.

## Voice and interaction

`/live-token` mints a single-use ephemeral Gemini Live token bound to the configured male voice, selected scope, audio modalities and declared board tools. A permanent Gemini key is never returned to the browser. The client handles PCM16 playback, transcription, stream interruption, microphone input, board tool responses and reconnection. The `show_board` tool blocks narration until its validated board is displayed. `select_subtopic` accepts only a numbered selected topic in the client list.

Generated stages can contain validated teaching actions with exact diagram indices and board-line indices. Prepared geometry uses its existing drawing cues. Each short subtitle is spoken as a Gemini Live cue, buffered on demand, and animated against the measured audio playback clock; completed visual targets remain visible and future targets stay hidden. This is cue-level timing, not phoneme alignment, and the scripted subtitles rely on Gemini faithfully narrating the cue. Legacy lesson data without actions and multi-page stages use approximate whole-board progression; use Prepare again to generate action-specific content where available. Pause stops the current Live session and retains its audio position. Resume and seeking start at the chosen cue's offset. Uncached speech uses the teacher's quota; short cues can introduce initial generation gaps and more Live turns. Saved cue audio is reused per teacher/device, and the total duration stays estimated until all cue lengths have been measured. No new paid service or permanent key is required.

Fresh classes use a continuous teaching prompt. Worked examples state the problem, explain each solution step and its reason aloud, and check the final answer. The review call also checks those spoken explanations.

## Storage, limits and admin

- KV stores reviewed, reusable lesson data and optional generated Biology images for 30 days. Cache keys include class, board, subject, chapter, subtopic, language and a complete-class marker. Old timed lesson keys remain distinct for compatibility.
- D1 stores personal encrypted connections and usage/failure counters. Analytics tables initialise idempotently on first use, preserving the existing credential table. Analytics failures do not fail a successful lesson. Counters retain 35 days; failure events retain 7 days.
- Browser IndexedDB stores lesson copies and natural audio by personal teacher UID, with 30-day audio retention and a 100 MB audio budget. No keys are stored there. A shared-device user must sign out of their personal Google account.
- No R2 subscription or cloud video storage is required. Exported WebM files are downloaded by the teacher. Cached lesson text and cached audio are distinct: live questions and uncached speech still use the teacher's Gemini quota.
- Rate limits apply per verified teacher. A separate high-limit IP bucket accommodates teachers sharing one school network. The existing low lesson-generation limit remains per teacher.
- `scimentra-mentor-admin.html` manages supported default/backup models, teaching guidance, subjects, archived lessons and recent failures. The server checks a verified Google email against `MENTOR_ADMIN_EMAILS`; hiding a button is not the permission check. Raw keys are never visible to admins.
- `scimentra-mentor-workbench.html` is the Academic In-charge lesson check. Cloud preview calls require that same verified admin identity. The preview flag cannot grant an ordinary teacher extra access.

Biology image generation is implemented but disabled by default. Enabling it does not enable billing. A teacher must also explicitly approve paid image quota for each new image. Text and Live availability on a free project does not establish image access. No paid model, billing plan or subscription is activated automatically.

## Deployment and verification

The production Cloudflare Git integration deploys `main` with:

```
npx wrangler deploy --config backend/teacher-mentor/wrangler.example.toml
```

Keep the existing D1/KV IDs, Firebase configuration and encryption secret. The public Worker URL is in `scimentra-mentor-config.js`. `wrangler.example.toml` also configures the optional broad IP limiter and the Academic In-charge email. GitHub Pages serves the frontend from `main`.

Run `npm test` on Node 22 or newer. Checks include entry-point syntax/assets, credential encryption and isolation, real response parsing, route persistence, draft/review validation, school/admin access, Live token constraints, mathematical layout, PCM WAV output, paid-image gating and 200 simulated cache replays behind one school IP. Simulation is not a live Google capacity test.

Real API acceptance requires a connected teacher project. Verify one new Mathematics lesson, one Physics lesson, actual male voice, a microphone follow-up, pause/resume, cached replay and mobile playback using that project. Automated tests and a successful backend health check do not prove those Google services currently respond. Browser visual QA covers direct entry, selected-name greeting, topic selection, clean chalkboard, diagrams and full-screen presentation.

On 4 December 2026 the owner connected a project with an actual Flash-Lite generation check. A fresh Division of Powers lesson passed draft/review generation and its worked solutions were inspected. Live Charon audio, progressive board playback, pause/replay/stop and silent board display worked in the deployed browser. A downloaded recording was decoded and checked for a 1920 x 1080 VP9 video stream and a non-silent Opus audio track. Physical microphone input and mobile-device playback still require device acceptance.

The root Teacher Mentor page and QR Teacher/Student entry were published through PR #1. On the released page, saved voice replay and single-step Explain again passed. A written follow-up returned the requested exponent solution and restored the original lesson. Google intermittently returned HTTP 503 during fresh generation; a quick transient failure on the verified teacher route is retried once within the existing deadline before trying other configured models. No billing upgrade or quota change is performed.

Prepared Class 6 pilots: Basic Geometrical Ideas (existing), Simple Equations (existing), Exponents and Powers / Multiplication of powers, Reflection of Light / Laws of reflection, and Structure of an Atom / Structure of an Atom. Other combinations use the scoped dynamic engine. These pilots do not replace verification of arbitrary generated topics.

## Student Personal Tutor (preview)

The Student AI Learning Tools card opens the same local player in a separate student role, with student greeting and QR scope, searchable subtopics, board drawing, short captions, timeline, fullscreen, replay and prepared worked examples. It does not redirect to ChatGPT or require an activation phrase. Other student learning tools keep their existing behavior. It does not use Foundation-level selection or a timed lesson target.

The standard Google Gemini API Additional Terms (https://ai.google.dev/gemini-api/terms, Age Requirements) prohibit API clients directed to or likely accessed by under-18s. The parent may sign in through the shared Firebase identity project, but student AI must never use teacher Gemini credentials or teacher generation endpoints, even via an adult's key. The preview loads only bundled, prepared lesson data; no student name, school, lesson query, microphone, or profile is sent to the teacher API. Visual preview is silent by default; an explicitly selected device voice must advertise localService=true and English. Device speech is a temporary accessibility preview, not equivalent to the natural Gemini voice. Its timing is estimated and resumes at the current phrase boundary. Unsupported topics show an explicit unavailable message, not a fabricated lesson or redirect.

Before enabling live AI for students, choose an eligible provider and approved credentials, verify under-18 terms and applicable privacy/guardian consent requirements, implement server-side age-appropriate safety controls, authenticated student access, minimal data collection, rate limits, and isolated student caches. Keep student identity out of provider prompts, restrict scope and prevent answers to assigned work, while allowing complete fresh illustrative examples. Do not enable open-ended voice, text doubts, new example generation or a paid service merely by exposing the existing teacher endpoints. Test live natural voice, question safeguards, actual browser/mobile playback and arbitrary chapters before production release.

### Parent-owned connection policy

Personal Tutor exclusively follows the parent-owned API model. The guardian, not the student or school, will authorise the account and usage costs. The current preview shows the Parent API Connection panel and the credential-free GET /parent/connection-status endpoint. All parent registration and student generation routes explicitly reject requests until a supported provider, verified guardian authorisation, independent parent identity, encrypted server credential storage, child privacy and rate limits are implemented. The preview never collects or stores an API key. Parent management must require independent authentication and reauthentication before change/revoke; never give the child the raw key or fall back to a teacher or school key. No provider-specific credentials are assumed or collected in this release. The standard Gemini API terms prohibit child-directed API clients even with a parent key; Google's Cloud service-specific terms also have restrictions on under-18 generative AI applications. OpenAI API under-18 guidance requires additional safety and applicable zero-data-retention protections. Provider eligibility must be verified before enabling the parent connection.

### Parent identity and credential vault foundation

Parent API Connection is collapsed by default. The status endpoint identifies the existing Teacher Mentor Firebase project; the client reuses its public web configuration. Parent sign-in uses a named Firebase app in the same project, transient in-memory authentication and a dedicated X-Parent-Token header. The header is not a security boundary; verified identity and administrator-managed D1 role grants enforce access. The server verifies a signed Firebase ID token via the identity service and verified Google account. GET /parent/connection returns only metadata for the signed-in identity; DELETE requires a fresh sign-in (five minutes) and removes only that identity's saved credential. Verified Google identity is not proof of adulthood, guardianship or child consent; those checks must be implemented before registration or student use. POST /parent/connection and all /student/* AI routes remain disabled. No provider request, API key collection or student data processing is enabled.

Provisioning checklist (not performed by code deployment): reuse the existing Firebase project, Cloudflare Worker and TEACHER_DB D1 database. Apply parent-schema.sql to the existing database; it creates parent_api_credentials and mentor_account_roles without modifying teacher_gemini. Grant parent_allowed=1 for verified guardians only, and teacher_allowed=1 only when also authorized as a teacher. Unregistered existing teacher accounts retain existing access; explicit parent-only or disabled accounts cannot access teacher routes. Enable PARENT_ROLE_CHECKS=1 under Worker vars only after migration and role grants are ready. Set a distinct PARENT_KEY_ENCRYPTION secret (32 random bytes, base64). The vault encrypts with AES-GCM and binds each ciphertext to the parent identity and provider. No separate Firebase project, database, or Worker is required. API key registration remains disabled pending a student-eligible provider, verified guardian authorization, privacy controls, per-parent usage limits and billing protections. Actual infrastructure migration, sign-in, role approval and provider integration require live verification.
