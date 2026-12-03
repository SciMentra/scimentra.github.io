# SciMentra Gemini lesson service

This Worker implements `/lesson` for the Teacher Mentor already integrated into the GitHub Pages teacher portal. It is source code ready for deployment; it does not become a running backend merely by committing it to GitHub Pages.

## Deploy once

1. In a Cloudflare account, create a Workers KV namespace named `SCIMENTRA_LESSONS`.
2. Copy `wrangler.example.toml` to `wrangler.toml` and replace the namespace ID. Keep the allowed origin `https://scimentra.github.io`. Add an explicit preview origin only for controlled development. Do not use `*`.
3. Set `GEMINI_API_KEY` as an encrypted Worker secret through the Cloudflare dashboard or `npx wrangler secret put GEMINI_API_KEY`. Never put it into GitHub source, a browser form or `vars`.
4. Confirm the `GEMINI_MODEL` available to the Google account. The example uses `gemini-4-hydrogen` and the Interactions API revision `2026-05-20`; model availability and quota must be verified in that account. No billing or paid plan is enabled by this repository.
5. Run `npx wrangler deploy --config wrangler.toml` from this directory. Wrangler bundles the shared mathematical renderer and lesson contract from the repository root. The existing Firebase project and `scimentraSchools/{uid}` active-school policy are reused.
6. Set `endpoint` in `scimentra-mentor-config.js` to the returned HTTPS Worker origin, without `/lesson`, and publish that small public configuration change. It contains no secret. Bump that configuration script's query version on the teacher page when changing it.

If a deployment already exists, use its endpoint and update its code/secrets instead of creating duplicates. A Cloudflare account, namespace and Gemini API key are required before generation can be enabled.

## API and access

`POST /lesson` accepts exactly the lesson scope:

```json
{"className":"6th Class","board":"IIT & NEET Foundation","subject":"Math IIT","chapter":"Introduction to Algebra","subtopic":"Constants and Variables"}
```

The browser forwards the existing signed-in school's Firebase ID token in the Authorization header. The Worker first bounds the request and token, then asks Google's Firestore REST API to read that school's record using the token. Google verifies the token and applies the existing database rules. `active` must be true and `schoolName` must be configured. A forged decoded JWT alone never grants access. This must be tested against the live Firebase project's security rules during deployment.

Prepared lessons remain available under the portal's existing teacher access rules. The existing complimentary algebra chapter includes a prepared Simple Equations lesson. New cloud generation requires an approved school login; anonymous generation is not exposed. Student tools and their access rules are unchanged.

The Worker checks a versioned KV cache, then calls Gemini to generate a structured lesson and separately review/correct it. Mathematical notation and diagram shapes are validated before saving. Reuse avoids generation calls for a saved lesson. Automated review does not prove academic correctness. No teacher names, school names, passwords or ID tokens are sent to Gemini; only the lesson scope and draft content are sent.

The service requires request and generation rate-limit bindings, rejects unapproved origins, limits payload size, cancels slow upstream requests, stores only validated lesson data, and never returns upstream secrets or raw error payloads. Cloudflare's rate limits are approximate; they are not a hard global spending cap. Configure provider quotas according to the account's budget.

## Status and verification

`GET /health` with an allowed Origin returns whether the required bindings and secrets are present. This checks configuration presence, not Gemini key validity or Firebase authorization. Run `node --test tests/scimentra-mentor-backend.test.mjs` from the repository root for mocked generation, storage, authentication rejection and validation checks. After deploying, verify one live request with an approved school account, cached replay, and rate-limit behaviour.

Current biology support is schematic primitives only. Realistic generated biology images and teacher question answering are separate stages; this change does not claim to implement them.

## Primary API references

- [Gemini structured output](https://aistudio.google.com/docs/structured-output)
- [Gemini Interactions quickstart](https://aistudio.google.com/docs/get-started)
- [Firestore REST authentication](https://firebase.google.com/docs/firestore/use-rest-api)
- [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Cloudflare rate-limit bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
