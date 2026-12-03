# SciMentra mathematical handwriting — Phase 2

The existing `scimentra-universal-handwriting-test.html` now plays authored worked lessons using the reusable stroke alphabet and a mathematical layout engine. It preserves the 1920 × 1080 board and live browser narration.

## Files

| File | Responsibility |
| --- | --- |
| `scimentra-handwriting-engine.js` | Original letter and symbol strokes, unchanged |
| `scimentra-math-engine.js` | Bounded notation parser, baseline metrics, nested mathematical strokes, wrapping and board pagination |
| `scimentra-math-lessons.js` | Worked examples, each with board content and its corresponding explanation |
| `scimentra-math-player.js` | Chalk animation, live speech, cancellation, pause/resume and board controls |

## Supported notation

- Fractions: `\frac{1}{2}` (including fractions inside fractions).
- Roots: `\sqrt{25}` and `\sqrt[3]{27}`. The radical bar spans the complete radicand.
- Powers and subscripts: `x^{a+1}`, `H_{2}O`, `x_{1}^{2}`.
- Combinations: `\frac{−b ± \sqrt{b^{2} − 4ac}}{2a}`.
- Existing Unicode symbols and supported letters remain available. A limited set of named commands, such as `\times`, `\pi` and `\leq`, is accepted. This is not a full LaTeX implementation.

## Reusable lesson interface

`SciMentraMath.layoutSteps([{content, say}], bounds, {height, color})` accepts authored steps and returns boards containing strokes and exact start/end ranges for their explanations. `content` may be a supported notation string or a structured `row`, `text`, `fraction`, `root` or `scripts` node. `say` is optional; custom content uses a spoken mathematical reading when an explanation is absent. There is no expression execution or automatic solving.

Rows use measured ascenders, descenders, scripts and fraction heights. A teaching step stays together when it fits a board. An unusually long custom step continues on another board with narration for that portion. Very large indivisible formulas shrink only while legible, otherwise an actionable error is shown.

Playback starts the chalk after the voice's start event. It advances only after both writing and narration settle. Resume repeats the interrupted teaching step so the explanation and its board content stay together. This is step synchronization, not guaranteed word-level timing. Voice identity and quality depend on the device. No audio recordings, cloud speech or API keys are used.

## Lesson links and verification

The default lesson is Fractions. `?lesson=quadratic` (or `fractions`, `algebra`, `roots`, `powers`, `physics`, `chemistry`, `biology`, `alphabet`) opens another lesson directly.

Run `node --test tests/scimentra-math-engine.test.cjs` for layout, bounds, notation and narration invariants. Device-specific live speech and fullscreen behaviour need real-device verification.

## Scope

This stage implements mathematical rendering and worked-example playback. The main Teacher Tools page now reuses it through the integrated Teacher Mentor. Prepared geometry and a Simple Equations example are available there without an activation phrase or ChatGPT redirect. The secure Gemini generation, automated review and KV lesson-storage source is in `backend/teacher-mentor`; it must be deployed and configured before new chapter generation is available. Realistic biological image generation remains a later stage.
