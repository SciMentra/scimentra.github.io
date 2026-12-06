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

## Student Personal Tutor

The Student AI Learning Tools card opens the shared blackboard player in the student role. It has centered headings, left-aligned details, full-width subtopic selection, icon controls, measured timeline, fullscreen with landscape locking where supported, and the green speech bubble. Controls hide during playback and reappear on interaction. Native browser fullscreen notices cannot be suppressed by application code.

Without a parent connection, only bundled prepared lessons and an optional on-device English voice are available. Unsupported topics ask for a parent connection. Student requests never use teacher Gemini credentials or teacher generation endpoints. The standard Gemini API Additional Terms prohibit child-directed API clients, including ones using a parent's key; the student adapter therefore uses an independent Workers AI connection.

### Parent-owned classes and questions

**Built with Llama.** [Llama 3.3 Community License](LLAMA-LICENSE.txt).

An approved parent signs in with Google using a separate transient Firebase app, connects their own Cloudflare Workers AI Account ID and scoped token, and explicitly authorises the selected chapter and account usage. Preparation covers four sections: concepts and visuals, introductory examples, graded applications, then misconceptions and recap. For each section, Cloudflare-hosted GPT-OSS 20B at low reasoning effort first writes ordinary spoken paragraphs through a bounded text stream. The script is checked for sufficient detail, split at sentence/word boundaries into speech sections of at most 500 characters, and checkpointed for 24 hours. Llama 3.3 70B Instruct FP8 Fast then returns a short JSON board plan constrained by the board response schema that references these paragraphs by index. The server attaches the original paragraphs; the board model cannot replace or shorten them. Every paragraph must be referenced exactly once in its original order. A failed board plan resumes from the saved script without regenerating it.

Missing board or diagram assignments are completed beside existing assignments while preserving explicit targets and their relative order. Repeated references retain the existing item on the board and are drawn only at their first occurrence. Out-of-range targets still fail validation. Each assembled section passes the shared stage contract and its own depth checks before another checkpoint is saved. Script and board requests each allow at most one bounded repair. A preparation ID keeps explicit rebuilds separate from cached or concurrent classes. The complete class then passes a separate Llama accuracy review and final depth/format validation before saving. Short board plans, reviews, probes and answers use native JSON mode; the bounded stream reader ignores reasoning fields and stores completed text only. Native JSON objects and JSON text are both supported.

Deepgram Aura-2 English Orion supplies the same male voice for narration and answers. Whisper transcribes spoken questions. Requests omit student name, school and profile; prompts contain only authorised academic scope, prior academic board content, the current stage, latest question and one bounded previous exchange.

The complete narration is prepared before Play becomes available. The inline circle shows completed audio sections. Audio is decoded before timing the class and scheduled against one Web Audio clock. Lessons and narration are cached under the parent's account for reuse. These are saved board-and-audio classes, not exported MP4 files. Account caches require a connection to load; no offline-download guarantee is made. A new class can take time and consume provider quota, while ordinary replay uses cached data.

Parent classroom revision 4 requests roughly 1000–1500 spoken words with concepts, visual demonstration, fully solved introductory examples, common errors and recap. Foundation classes require labelled Main-level and Advanced-level applications within the selected grade. A final depth check rejects summaries below 800 spoken words or eight stages, missing challenge levels, or incomplete worked explanations. Each generated example section additionally requires two solved examples, multiple board lines and at least 80 spoken words per example. The check runs again after review; structural checks do not guarantee educational correctness. Earlier summary caches are preserved but are not reused for new classroom preparation. Native JSON-mode response objects are accepted as well as JSON text, so valid probes and answers are not discarded.

The inline percentage is a phase-weighted preparation estimate: saved scripts and completed board sections advance to 32%, the reviewed class reaches 40%, and completed narration sections advance from 40% to 100%. It advances on completed work rather than on a timer. The current preparation phase and elapsed time remain visible. Old clients receive a refresh instruction instead of treating a progress response as a finished class.

One microphone tap starts turn-taking: after a short silence the recording is transcribed, the current question and complete answer replace the prior bubble contents, the reply is spoken, and listening resumes. Close or End voice chat cancels pending work and releases the microphone. The original class stays paused at its current position. Microphone recordings are not persisted by SciMentra. Generated answer text is retained for up to 20 minutes to authorise speech retrieval; prepared classes and their narration remain saved.

### Identity, credentials and usage controls

The existing Firebase project, TEACHER_DB D1 database and LESSONS KV are reused. Parent management uses X-Parent-Token and verified Firebase identity; D1 parent_allowed=1 is required for provider access. Registration records a guardian declaration but does not grant approval or teacher access. Existing teacher-only credentials remain separate. Apply parent-schema.sql, retain PARENT_ROLE_CHECKS=1 and a distinct PARENT_KEY_ENCRYPTION secret (32 random bytes, base64), and set PARENT_TUTOR_ENABLED=1. Wrangler keep_vars preserves dashboard role settings. The legacy single-adult provider pilot remains independently gated.

Provider keys are AES-GCM encrypted and bound to the parent identity and provider. The child receives only a 24-hour opaque chapter-scoped session token in sessionStorage. Parent authentication signs out after authorisation. Session tokens cannot manage keys or teacher accounts, and immediately fail when the saved credential changes or is revoked. Fresh parent authentication is required to connect, authorise or revoke. Disconnect this device removes its chapter ticket without deleting saved classes.

Application ceilings per parent per UTC day are 12 new class starts, 100 combined text/transcription/connection-check attempts and 600 uncached speech calls, with 120 student requests per minute and existing parent-management limits. Class sections, per-section repair and accuracy review each count against the text ceiling. Four script requests, four short board requests and review normally use nine text calls. Resuming an existing preparation does not count as another class start; retries still count against the text ceiling. Spoken questions use both transcription and answer attempts. Limits count attempts, do not guarantee a monetary cap and are independent of provider quota or charges. Use a token scoped to Workers AI on one account; never enter a global API key. Role approval and consent do not themselves establish regulatory compliance; deployment operators remain responsible for provider/model terms and applicable child privacy obligations.

Automated tests verify role/scope isolation, expiry and revocation, cached class/audio reuse, exact current question context, stored-answer speech authorisation, bounded microphone input and automatic turn detection. Browser QA uses an explicitly simulated parent transport. Actual provider voice, microphone quality and physical mobile orientation require verification with an authorised connected parent account and real device.

### Continuous Teacher Mentor playback and classroom depth (revision 3)
Teacher lessons now use the reviewed Gemini generation flow rather than short packaged previews. Both Gemini API routes receive class, board, subject guidance and the classroom teaching plan. Foundation lessons should include complete concept teaching, two or three foundational worked examples, one or more solved Main-level applications and one or more solved Advanced-level applications within the selected class/subtopic, common misconceptions and recap. Older cached lessons regenerate once on ordinary open. Parent-owned student classes use the separate flow above. The teacher playback path captures all required narration cues before playing, caches owner-scoped PCM, and schedules decoded audio against one Web Audio clock; the blackboard and subtitles advance against measured audio time. First playback requires additional audio preparation, and may use the teacher project's existing quota; no further cloud requests are necessary during scheduled playback. Very long lessons may need step-by-step playback if the device memory cap is exceeded. Live microphone questions remain a separate Gemini Live session. Automated prompt and scheduling tests do not establish textbook-level correctness or prove playback on every mobile device.
