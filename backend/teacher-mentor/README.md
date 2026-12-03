# SciMentra personal Gemini connection (phase 1)

This branch extends the existing Teacher Mentor modal. QR destinations, Teacher/Student role selection, school authentication, class/chapter/subtopic selection and other tools are not replaced. Prepared lessons remain available. Cloud generation retains existing approved-school authorization and adds a separate personal Google teacher identity. An individual teacher connection does not grant school access.

## Cloudflare and Firebase setup before enabling
1. Create a **separate Firebase project** for personal teacher identity. Enable Google sign-in, add `scimentra.github.io` and the testing origin to Authorized Domains, and register a web app. Review the project's sign-in policies. Do not change the school Firebase project or grant teachers access to its Firestore. Copy the new public web config into `teacherFirebase` in `scimentra-mentor-config.js` only after testing.
2. In Cloudflare create/reuse the lesson KV namespace, create a D1 database named `scimentra-teacher-credentials`, copy `wrangler.example.toml` to `wrangler.toml`, fill binding IDs and personal teacher Firebase project ID/web API key, and retain the original school Firebase project ID. Verify the configured Gemini model and Interactions API revision with a pilot teacher's AI Studio project. Do not silently select paid models.
3. Apply schema: `npx wrangler d1 execute scimentra-teacher-credentials --remote --file schema.sql --config wrangler.toml`.
4. Generate 32 cryptographically random bytes (e.g. `openssl rand -base64 32` locally) and store the value via `npx wrangler secret put TEACHER_KEY_ENCRYPTION --config wrangler.toml`. Never commit it. Back it up securely; losing it requires teacher reconnection. Never set a shared Gemini key; the Worker no longer uses it.
5. Deploy `npx wrangler deploy --config wrangler.toml`. Set the public Worker HTTPS origin (no path) and personal Firebase config in the public config script; bump script versions. Do not enter secrets there.
6. In the existing Teacher Mentor, sign in with Google, open AI Studio, paste a personal key and select Test Connection & Save. The test makes a small model request and can use quota or incur costs on a paid project. Disconnect deletes the encrypted stored credential; revoke compromised keys in AI Studio.

## Architecture
The Worker verifies the teacher Firebase token with Google's accounts lookup and verifies the existing school token with Firestore before cloud lesson generation. D1 stores AES-GCM ciphertext with an independent random nonce and UID-bound authenticated data; the key is a Worker secret. No raw key is returned, persisted in browser storage, or placed in generated lessons. Do not enable request-body logging. Connection status means a previously successful test, not guaranteed quota or current validity. Only the authenticated teacher's own stored key is used for new model requests. Validated lesson content (no identity or key) may be shared in the existing KV cache; pending generations are isolated by teacher. Existing local/prepared playback does not consume Gemini quota.

## Verification
Run `node --test tests/*.test.*` on Node 22. Test two separate personal Google accounts against a staging Worker, rejected school tokens, failed key replacement, disconnect, and cached replay. Verify school rules and student navigation remain unchanged. Use separate staging credentials/storage. No production endpoint or Firebase configuration is supplied in this branch.

## Remaining stages
The existing board renderer and prepared lesson player remain unchanged, including its current browser voice. Gemini Live audio, natural male voice, real-time synchronization and interruption, Physics/Chemistry expansion, realistic Biology visuals and media storage are separate work. This phase does not deploy a Worker or claim live voice integration.
