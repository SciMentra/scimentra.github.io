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

The Worker runs from `worker.mjs`. Teacher Mentor verifies a personal Firebase Google identity. Video and lesson generation outside the published complimentary chapters also requires an approved-school Firestore credential. Credentials are stored in D1 as AES-GCM ciphertext, with independent nonces and UID-bound authenticated data. `TEACHER_KEY_ENCRYPTION` is a Worker secret. It must never be committed or replaced casually. Losing that secret requires teachers to reconnect.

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

Personal Tutor uses the saved-video engine shared with Teacher Mentor. Production sets `PARENT_TUTOR_MODE="gemini-video"`. The parent connects only a Gemini API key, authorises a chapter, and signs out of the separate transient Firebase app. An existing Gemini connection and valid chapter ticket can be reused without pasting the key again. There is no Groq connection field in this student flow. Old continuous-teaching and Groq-connection routes return a refresh instruction instead of silently using the retired flow.

The student selects a subtopic and presses the board’s Play icon to prepare the complete video. Preparation is an account-owned background job with real progress, saved checkpoints, bounded provider retries and signed media playback. Once ready, Play watches the saved video; replay does not regenerate its lesson or narration. Preparing a new video and asking questions use the parent’s Gemini allowance. Availability remains subject to the parent project’s provider quota. A new video requires the approved uploaded textbook reference for the selected scope, and source revisions are part of its cache key.

The lesson follows the student **Learn a Concept** prompt: meaning, prerequisites, simple explanation, important rule/formula/idea, two distinct easy illustrative examples, one Foundation-level connection, a common mistake, and one unanswered self-check. The two examples occupy separate boards. The app constructs narration actions so every heading, board line and diagram label is spoken in order before its explanation. Charon is prompted as a male Indian English teacher at 120–135 words per minute. Captured speech above the normal reading target is stretched without changing pitch to at most 130 words per minute; comfortable slower speech is not sped up. These checks measure whole-section pace and do not prove pronunciation or educational correctness.

Video playback opens no microphone and inserts no automatic quizzes or understanding pauses. The student opens the question box or taps the microphone icon when they have a doubt. The video pauses at its measured media timestamp and a Gemini Live session receives that exact saved-video context. Explanations can include board work inside the question popup. Pressing Play stops the voice session and resumes the video from the saved timestamp. Concept doubts and new teaching examples may be fully explained; a student exercise, test, practice or self-check receives one guiding hint at a time, without revealing or confirming its final answer. Model instructions do not guarantee that every generated answer complies.

The approved student appearance remains: parent connection first, visible subtopic picker, a 16:9 board with school and student names, the Teacher Mentor timeline with elapsed/total time, and the same seven playback icons: back 10 seconds, Play/Pause, forward 10 seconds, next subtopic, question, microphone and fullscreen. The timeline supports seeking. The question icon opens the same question popup as Teacher Mentor, with a text box, Send button, microphone control, current question and tutor reply. The microphone icon opens this popup for spoken questions and their transcripts too. Any clarification board work appears inside the popup. Closing the popup returns to the paused lesson; Play resumes from the same position. Fullscreen controls hide during playback and reappear on touch. There is no white microphone strip, subtitles burned into the video or custom fullscreen exit instruction. The Personal Tutor expand icon uses the existing page-expanded board view rather than requesting browser-native fullscreen, so it does not trigger the browser’s exit-instructions banner. Browser bars may remain visible, and the board follows the phone’s current orientation rather than requesting a landscape lock. Teacher Mentor retains native fullscreen.

### Identity, credentials and storage

The existing Firebase project, parent role checks, D1 database, LESSONS KV, video Durable Objects and browser-rendering binding are reused. No migration or teacher credential is needed. Parent keys remain AES-GCM encrypted, bound to the parent identity and provider. The student holds only an opaque, expiring, chapter-scoped ticket in sessionStorage. Tickets cannot manage keys or access another parent’s videos or another chapter. Changing or revoking the connection invalidates its tickets. Disconnect this device removes the local ticket, stops playback and discards pending library responses without deleting the account’s saved videos.

Student jobs use the private owner namespace `parent-video:<uid>` and save the parent ID and audience, never the API key. Generation and speech retrieve the current parent key only inside the Worker. Video manifests disable captions and record a separate student voice/content revision. Teacher video ownership, chapter access and the default teacher narrator remain independent.

New student videos count against the existing daily `generatedLessons` ceiling only when a new job is actually created. Cached replays and reconnecting to an existing job do not start another generation. Existing per-parent request limits still apply and do not guarantee a monetary cap. Retain `PARENT_TUTOR_ENABLED=1`, `PARENT_ROLE_CHECKS=1`, the existing `PARENT_KEY_ENCRYPTION` secret, D1/KV bindings and `keep_vars` deployment behavior.

Automated tests cover Gemini-only transport, approved-source use, cached video reuse, role/chapter isolation, revoked/expired tickets, exact paused-position voice context, board-text narration coverage, normal speech pacing, the real student DOM entry, parent connection restoration, microphone denial/retry, fullscreen controls and exact resume. Gemini responses, audio capture and browser rendering are simulated in these tests. A live connected parent account and a real phone are still needed to confirm model availability, actual accent/pronunciation and physical microphone quality.

The former continuous-teaching and Groq adapters remain in source for compatibility tests and historical lessons, but the production mode blocks their student preparation routes. Re-enabling those adapters would require an explicit deployment configuration change.

### Continuous Teacher Mentor playback and classroom depth (revision 3)
Teacher lessons now use the reviewed Gemini generation flow rather than short packaged previews. Both Gemini API routes receive class, board, subject guidance and the classroom teaching plan. Foundation lessons should include complete concept teaching, two or three foundational worked examples, one or more solved Main-level applications and one or more solved Advanced-level applications within the selected class/subtopic, common misconceptions and recap. Older cached lessons regenerate once on ordinary open. Parent-owned student classes use the separate flow above. The teacher playback path captures all required narration cues before playing, caches owner-scoped PCM, and schedules decoded audio against one Web Audio clock; the blackboard and subtitles advance against measured audio time. First playback requires additional audio preparation, and may use the teacher project's existing quota; no further cloud requests are necessary during scheduled playback. Very long lessons may need step-by-step playback if the device memory cap is exceeded. Live microphone questions remain a separate Gemini Live session. Automated prompt and scheduling tests do not establish textbook-level correctness or prove playback on every mobile device.

### Official SciMentra textbook references (Teacher Mentor only)

The printed QR links, chapter selection, teacher credentials and saved video player remain unchanged. The existing standalone Academic In-charge page, `scimentra-mentor-admin.html`, is not a new teacher workflow. Its Official textbook references section uses the existing server-verified administrator account. Enter the exact five labels from the QR-linked scope (class, board, subject, chapter, subtopic). Select a local text-based PDF (up to 25 MiB), enter the PDF page range for one subtopic (up to 20 pages), and extract selectable text using a sandboxed browser frame with pinned PDF.js 6.5.438 from jsDelivr. No PDF bytes are uploaded to the SciMentra backend. Review the extracted page-marked text against the original, remove unrelated text, correct equations, add missing diagram explanations, include edition/page information, save a draft and confirm academic approval. Manual paste is available. Scans, OCR and automatic extraction of diagrams are not supported; use reviewed text instead. Extraction requires browser access to the CDN and must be tested on the deployed admin origin. The extractor frame cannot access admin storage or credentials. The existing admin authentication still protects all persistent reference reads and writes.

Only approved references are stored under private LESSONS KV textbook keys; never commit actual book contents to public GitHub. Drafts do not alter approved sources. Approval/withdrawal takes effect subject to KV propagation. New Teacher Mentor generation, including saved-video jobs, automatically receives the approved material with generation, review and repair prompts. This uses the teacher's existing Gemini project and counts toward its normal quota. Approve only content authorised for transmission to that provider; no student records or secrets. The AI can still make mistakes and prompt isolation is not a guarantee against disclosure. Existing lessons remain available when a reference is missing. Generated video jobs are versioned by source digest; existing saved videos are retained and must be prepared again to use new material. Gemini-only Personal Tutor videos also require and use these approved references.

Before deployment, test administrator/non-administrator access, a real QR lesson with and without an approved source, review a newly generated video, check approval/withdrawal and verify existing saved playback on mobile. No additional service binding or subscription is required, but KV and Gemini quotas still apply.

### Whole-book PDF manager (Teacher Mentor only)

In the existing standalone Academic In-charge page, enter the exact QR class, board and subject labels, then select the entire official textbook PDF once. The isolated browser extractor supports up to 100 MiB, 600 PDF pages and two million characters of extracted text. It reads embedded SciMentra QR hyperlinks and optionally scans page images using native BarcodeDetector or the pinned jsQR decoder. QR image recognition is best effort; if codes are not found, paste the original chapter QR URLs together. The existing QR URLs carry the authoritative chapter and subtopic labels; there is no separate complete syllabus catalog in the teacher entry page. The tool does not fabricate scopes from unmatched headings.

Set the first theory PDF page to exclude the table of contents. Exact normalised heading matches suggest text sections; ambiguous/missing headings are flagged. For unresolved items choose a PDF page range or paste corrected text, then mark each reference reviewed. Check the displayed scope count against the full prescribed syllabus; a missing QR URL cannot be inferred reliably. Verify formulas, tables, diagrams and worksheet boundaries against the PDF. Scanned PDF text requires manual preparation. The original PDF remains in the admin browser. Only reviewed reference text is saved privately in KV, never public GitHub.

Save one verified book draft, confirm and approve it. A draft does not alter the currently approved edition. Approval replaces the book for that exact class/board/subject using one KV record; propagation is subject to KV consistency. Individual approved corrections override the book and remain active across book replacement. The existing QR teacher workflow remains unchanged. New video generation uses the approved matching reference; existing saved videos remain available and need Prepare again to regenerate against the new edition. No additional teacher key or paid service is required, subject to existing quotas.

Before deploying: test a real full textbook with the existing QR codes, native and fallback QR decoding on target browsers, all expected subtopic mappings, large-book memory and quota limits, admin/non-admin access, edition replacement/withdrawal and real Gemini lesson review. The automated tests use sample data, not actual SciMentra books.


### Textbook-first source for all AI tools

All generated teacher and student content uses the matching published textbook reference as its primary source. Exact QR class, board, subject, chapter/assimilation and selected subtopic labels remain authoritative. Missing sections use general class-appropriate content. Storage or transport failures are reported and never silently treated as a missing textbook. Draft references remain inactive.

Board Work and every other external teacher/student prompt, including AI Foundation tools, worksheet hints, teaching support, answer-key help and Gemini interactive quizzes, use the shared `scimentra-textbook-tools.js` bridge. The bridge checks `/textbook/availability` without exposing reference text, then obtains the matching published sections through `/textbook/context`. Source reads require a verified school, teacher or parent identity, or a valid chapter-scoped parent tutoring ticket. Student source reads never borrow the teacher's connection. A missing reference does not require an additional login. An existing verified connection is reused; otherwise the reader signs in with Google for this browser session. No AI key is requested or stored by the source bridge. Parent AI setup continues without administrator approval.

External AI apps receive the actual matching textbook excerpts together with the existing tool instructions and answer restrictions. For prompts that fit the existing 5,500-character link limit, the normal prefilled-link flow remains. Longer prompts use an explicit Copy and open ChatGPT dialog so source material is never silently truncated; the user pastes the complete prompt into ChatGPT. Interactive Quiz retains its copy-and-paste flow into Gemini. No personal API token is included in a prompt. The approved academic source remains private in KV and is never committed to public GitHub.

Parent-owned Personal Tutor uses the same references for narration, board preparation, repair, review and clarification. Its preparation/cache identity includes the textbook revision; a newly published or changed reference creates a fresh class instead of reusing older general teaching. Teacher Mentor already versions lessons and saved-video creation by reference revision. Live clarification and Biology illustration requests now receive matching textbook references as well; illustrations require a lesson prepared from the current reference.

Whole-book records retain their exact subtopic scopes for chapter-only tools. Existing records remain readable through their original QR subtopic labels. The mapper accepts the existing teacher, AI Foundation, worksheet and quiz QR routes and supports chapter-only QR links. PDF extraction still uses selectable text and requires review of equations, tables and diagram descriptions. The raw PDF is not uploaded. Source publication is managed only by the Academic In-charge through Textbook Manager, now accessible from the homepage menu. Approve the book after mapping/review to activate it for AI tools.

Regression checks cover published/draft separation, exact scope and selected-subtopic matching, whole-chapter resolution, missing/partial references, verified source access, student/teacher isolation, explicit service errors, and student class regeneration when textbook references change. These simulated checks do not establish that every prescribed book is uploaded or that the generated teaching is academically error-free.



## Live student teaching

Personal Tutor now starts a conversation for the selected subtopic instead of preparing a full class. Selecting a topic makes Start live class available; the user gesture opens audio and the microphone. The first `/student/tutor/live` request creates a short greeting and prerequisite question without a text-model call. Each spoken or typed student answer produces just the next short teaching turn, a focused check question and synchronised board actions. The next turn receives the recent conversation, a private answer guide, cumulative learning state and the currently approved textbook source. There are no predetermined warmup/check markers in this flow. Teacher Mentor saved videos and prepared preview lessons retain their existing paths.

Speech uses the parent's existing Workers AI connection, the existing transcription service and the same Orion voice. Only one upcoming short action is prefetched. Board targets advance from measured speech time; completed matching lines remain visible when a turn adds another step. A spoken interruption stops narration and sends the actual doubt and delivered action index. The tutor waits for the next answer, rather than automatically playing another prepared section. This is short-turn speech processing, not a native streaming audio conversation; provider and transcription latency still apply.

Deployment adds the `STUDENT_TUTOR` Durable Object binding and `student-live-tutor-v1` SQLite migration from `wrangler.example.toml`; the exported class is `StudentTutorSession`. The existing main-branch Cloudflare deployment applies the migration. No new credential or manual D1 schema change is needed. Each class has its own serial request queue, private state, revision checks and recent response receipts. Lost responses are recovered with read-only status requests, never an automatic repeat of generation. Classes expire with the parent's chapter ticket, no later than 24 hours; the alarm deletes their transient state. Existing daily parent quotas and chapter authorisation continue to apply, including one class-start attempt when opening a live class. The API accepts voice synthesis only for validated teaching actions from the matching class and revision. Raw audio is not stored.

Check `/health` for `studentLiveTutorVersion: 1` and `studentLiveTutorConfigured: true` after deployment. If the new binding is missing, live teaching reports a service-update message and does not fall back to full-lesson preparation. The frontend script versions must deploy with the backend. Validate microphone permission, speaker echo, interruptions, pause/resume, typed answers and mobile full screen on the intended phones before treating physical voice performance as verified. Automated tests use simulated student turns and provider responses.


## Parent Gemini connection for live teaching

New Personal Tutor connections now accept the parent's Gemini API key from Google AI Studio. Cloudflare continues to host the Worker, chapter-authorised sessions, storage and board delivery; it is not the AI provider for the live tutor. The student setup form contains a single masked Gemini key field and no Cloudflare Account ID or Workers AI token fields. Existing Gemini credentials in the parent vault can be reused. Previous Workers AI chapter tokens are not restored by the new frontend, and the live endpoint rejects a non-Gemini credential with a reconnect instruction.

A new connection is saved only after a Gemini text probe and a Charon speech probe succeed. The key and proven text route are encrypted in parent_api_credentials under provider gemini, independently of teacher_gemini. Only a scoped chapter ticket reaches the student. Live turns use the existing configured Gemini text routes and a bounded structured teaching schema. Gemini Interactions recognises the bounded WAV speech input and generates Charon audio with the configured GEMINI_TTS_MODEL / GEMINI_TTS_FALLBACK. WAV output is validated and returned as audio/wav; board progress follows the measured audio time as before. Credential and quota errors do not trigger a different project or AI provider. Raw audio is not persisted. Existing saved-class provider support remains for older prepared material, while new connections and all live teaching use Gemini.

The Gemini implementation follows the official speech and inline-audio request formats:
https://ai.google.dev/gemini-api/docs/speech-generation
https://ai.google.dev/gemini-api/docs/audio

No new binding, secret or database migration is needed for this provider change. The existing main-branch Worker deployment and GitHub Pages deployment must both complete. /health now reports studentTutorProvider: gemini. Physical microphone and real parent-project quota acceptance still require a signed-in device test; automated tests simulate provider responses and verify the full encrypted-credential to live-turn, speech and transcription path.

Parent setup accepts bounded, header-safe keys up to 1,600 characters, including current AI Studio authorization keys and older standard keys. Google validates the credential; setup does not require the legacy `AIza` prefix or truncate keys at 200 characters. See https://ai.google.dev/gemini-api/docs/api-key for the current key types. A pasted key remains masked in the form during connection and after validation, authentication, transport or provider failure. It clears after the server confirms that both probes passed and the key was saved, or when the parent signs out or closes the tutor. The form shows connection progress or an error beside the Connect Gemini button, stays open on failure, and allows retry without pasting again. Unsaved keys are never written to browser storage. Regression tests exercise these form transitions and the full long-key probe/vault/session path with synthetic credentials.

The student entry preselects the first authorised-scope subtopic and presents a visible **Start live class** action. Saving a new key also activates the selected chapter using the guardian consent already supplied in that form; it does not start the microphone or speech automatically. Start can activate an existing saved connection after the guardian confirms chapter consent, without resubmitting the key. Missing parent sign-in or consent opens the connection panel and displays the required next step. Audio is unlocked during the Start gesture, before the chapter activation request. Start then opens the live controller directly; it does not prepare a full lesson or require a second play click. The primary Start action remains visible until the first live turn arrives. Repeated clicks cannot duplicate chapter activation or launch after close. Teacher preparation keeps its existing workflow. Regression tests run the actual student UI, player and live controller with simulated microphone/voice and parent transport, including first Start, typed replies, consent failures, denied microphone/text fallback and voice error display. A real signed-in microphone session remains a device acceptance check.


## Continuous voice and board teaching

Personal Tutor presents voice controls and the writing board, without a chat composer, chat button or subtitles. Teacher Mentor keeps its captions. The live tutor explains in connected short turns and continues automatically. It asks occasional understanding questions, allowing five seconds for a spoken answer; if none arrives, it explains or gives a hint and continues without inventing a student answer or evidence of mastery. Completion leaves the microphone listening for a final doubt. There is no fixed conversation-duration timer in this live path.

A student's voice interrupts current narration and cancels the pending continuation. Questions received during generation are queued and answered before the unspoken generated step. The next model request identifies the actual delivered revision, action and speech offset, so it can address the doubt and return to the unfinished point. Automatic continuations use the existing chapter scope, revision checks and idempotent receipts, with no fabricated student text. They use the parent's normal Gemini quota. Periodic checks are enforced after successive explanation turns but an unanswered check does not stop teaching.

Generated live boards use up to five short boardLines before conversion to the validated board format. A rejected teaching structure or incomplete JSON receives at most one format repair using the same scope, history and student question. Each attempt uses the existing parent text quota. Invalid shapes, targets, oversized content and premature completion remain rejected; no invalid board is committed. Credential, quota and transport errors do not trigger a model-repair loop. Recoverable step or speech failures keep the microphone active, allowing the next spoken question to recover. Unknown request outcomes are checked through read-only receipts rather than repeated generation. Parent authentication, provider quota exhaustion and unavailable microphone access still require a visible retry or parent action.

Deploy frontend assets and the Worker together; /health reports studentTutorFlowVersion: 2. Automated checks simulate silence/continuation, spoken interruption, doubts during generation, bounded repair, receipt recovery, microphone retry, and the voice-only UI. Real-device microphone, speaker echo and actual provider latency remain acceptance checks.

### Minimal student classroom and DOM startup regression

The student view presents the original visible Parent Gemini connection section followed by the teaching board, one Start/Pause/Resume control, microphone status and full screen. There is no header settings button. The connection section opens for parent setup and collapses to its visible connected label after activation; parents can reopen it normally. The earlier page and board colours are retained. The first selected subtopic is reused and a valid saved chapter ticket restores the existing connection. Legacy preparation, video, navigation, download, text-question and illustration controls remain in a hidden compatibility container for shared controller code; updates cannot expose them in the student classroom. Teacher Mentor keeps its separate controls.

A previous player change queried the subtitle element from the overlay after moving it into a detached stage, causing a null-element exception before the parent connection could mount. The player now captures its element references before moving nodes and keeps required controller nodes attached inside the overlay. If mounting fails, the incomplete screen is removed and page scrolling restored instead of exposing partially initialized teacher controls. The entry regression tests use linkedom as a development-only DOM dependency and run the actual selector, popup, player, live-controller and UI scripts. They reproduce the original detachment failure and verify the visible control set, hidden legacy controls, actual parent form mounting, saved-ticket restoration, spoken interactions and startup cleanup. Audio and provider transport remain simulated.


### Prepared student lessons (supersedes live-turn playback)

Personal Tutor now follows Teacher Mentor's prepared-board pattern. Starting a
new subtopic prepares and checks the text and board once, with checkpointed
recovery. The client narrates short board sections, synchronizes the writing to
audio progress and loads only the next section ahead. This is not a video
download. Previously saved lessons and parent-scoped voice sections are reused.
The student can answer a short opening check and one check at a difficult point,
or interrupt with a spoken doubt. The tutor explains on the board and returns
to the same position automatically. Classroom questions are cached per parent
and saved lesson; actual answers and new doubts still use the parent's quota.
The parent sign-in, consent, Gemini key and Charon voice remain unchanged.
A real signed-in phone test is still needed for microphone echo, latency and
interruption handling. Deploy both the Worker and the website from main.

### Groq preparation and Gemini teaching

Personal Tutor now has two fixed provider roles. Parents add their own Groq key
after connecting Gemini in the existing parent section. Groq (`openai/gpt-oss-120b`
by default, configurable with `GROQ_LESSON_MODEL`) prepares and checks new lessons,
including the narration script, board actions and Foundation worked examples.
The selected, approved textbook reference is required for new Groq preparation.
Gemini provides all narration, speech recognition and spoken doubt responses.
There is no automatic cross-provider fallback on quota or authentication errors.

The Groq credential is nested in the existing encrypted parent vault payload;
no schema migration, shared provider key or extra secret is needed. The Gemini
key remains available to its existing adapter. Replacing Gemini preserves Groq,
and adding or replacing Groq changes the vault fingerprint, invalidating old
chapter tickets. The client activates a fresh chapter ticket after a successful
save. The chapter response exposes connection flags only, never either key.
Guardian consent explicitly covers the selected textbook section sent to Groq
and speech sent to Gemini. Existing cached classes can still be reused without
new preparation. Quota errors retain completed preparation checkpoints; Groq
preparation and Gemini interaction use separate application usage counters.

Groq preparation is sized for the free account's per-minute limits. Larger
references are read in saved UTF-8 excerpts, with a bounded working coverage
guide; no source suffix is silently discarded. These derived notes are labelled
as working notes rather than a new approved textbook. Each complete teaching
board receives its own saved accuracy check instead of sending the entire
class in one review request. Existing completed lessons and partial scripts
remain reusable. Output reservations leave conservative prompt headroom; this
estimate is not an exact tokenizer or a guarantee of an account's allowance.

Remaining-token/reset headers save a preparation cooldown. The client displays
the wait and resumes automatically, including after a refresh. Temporary Groq
429 responses honor a bounded retry delay; daily limits, request-size failures,
authentication errors and application limits are not automatically retried.
The provider's diagnostic body is used only for limit classification; raw
messages, organization identifiers and keys are never returned or logged.
First-time preparation may take several minutes on a free account. Saved
replay does not repeat textbook preparation. `/health` exposes
`studentPreparationRateLimitsVersion: 1` for this behavior.

All parent speech uses Charon with an Indian English male classroom-teacher
style instruction. The voice cache revision is `gemini-charon-indian-v2`, so old
audio does not hide the new delivery. The actual accent, pronunciation and audio
quality require listening on a signed-in device; the configuration is not an
acoustic guarantee.

Understanding checks allow five seconds for an answer. Actual speech cancels
that timer. Silence reuses the checked explanation and continues without
inventing a student answer or making a new text-model call. Doubts received
while feedback is being prepared are answered before older feedback is spoken.
The microphone remains available for final doubts after the recap. Supported
browsers keep the screen awake during the class; pause and close release it.
The existing subtopic picker, board, hidden captions/chat and classroom style
remain in place. Cancellation is available while preparing a lesson.

Regression checks cover encrypted dual-key setup/rotation, no cross-provider
credential forwarding, complete book-grounded Groq preparation, Gemini-only
voice and doubts, checkpoint recovery, cached replay, silence continuation,
follow-ups during generation and final-question listening. Provider requests and
audio are simulated; a real parent connection and phone microphone/voice check
remain required for device acceptance. `/health` identifies this deployment with
`studentDualProviderVersion: 1` and `studentPreparedTutorVersion: 2`.
