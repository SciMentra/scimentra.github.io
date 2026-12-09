# SciMentra whiteboard rendering pilot (offline)

This is a separate academic-in-charge experiment, **not a deployed Teacher Mentor or Student Tutor feature**. It adds no dependency to the production Cloudflare Worker or QR player and does not change authentication, provider credentials, quota settings or shared caches. No cloud charges are initiated by these scripts.

## 1. Prepare textbook source

Install Python 3.10+ and Poppler (pdftotext). Select the exact pages for one subtopic:
```sh
python tools/whiteboard-pilot/whiteboard.py pdf-source chapter.pdf source.json --first 1 --last 3
```

Inspect the page-numbered source packet against the PDF before using it. Mathematical symbols, tables, scanned pages and diagram labels can be lost in extraction. The packet is a source input, **not a generated lesson**. No OCR or provider calls are made. Do not commit textbook PDFs or generated packets to this public repository. Future integration must carry the reviewed packet into generation AND accuracy review, treat its contents as untrusted source data, and isolate any source-derived lessons by owner and source digest rather than the current shared scope cache. The initial UI should be restricted to Academic In-charge/teacher accounts with explicit source-sharing consent.

## 2. Curated Manim animation

Install Manim Community with its native dependencies, including LaTeX. From the repository root:
```sh
manim -qh tools/whiteboard-pilot/algebra_identity.py AlgebraIdentity
```
This produces a silent, illustrative geometric proof of the algebraic identity for positive side lengths. Review the geometry and labels before using it in a class. The existing SciMentra engine remains responsible for handwriting, lesson narration and interaction. No arbitrary AI-generated Python is executed. A later integration should use a bounded, validated scene schema and a small library of reviewed animation templates. Match each clip to a measured audio cue, not an estimated narration duration.

## 3. MP4 export

Install FFmpeg and FFprobe with libx264/AAC support. Download a finished Teacher Mentor board recording (WebM) using the existing UI:
```sh
python tools/whiteboard-pilot/whiteboard.py mp4 class.webm class.mp4
```
The converter requires an audio stream, encodes H.264/AAC, retains the recorded board and voice, and verifies that both streams exist. It refuses to overwrite existing files. It does not regenerate narration. For a silent Manim animation, pass a separately recorded, already synchronised voice track with `--narration voice.wav`. The video length controls the export in this mode: short audio is padded, longer audio is clipped. Review timing manually.

## Deployment gates

- Run the commands on the real sample textbook, a real Teacher Mentor WebM and the Manim example; visually inspect the proof, audio and MP4 playback on Android.
- Connect PDF-grounded generation to the current reviewed lesson pipeline only after private caching and source validation tests pass.
- Deploy a separate authenticated render service only if automatic cloud rendering is needed; enforce CPU/memory/time limits, storage expiry and explicit cost approval. Never expose Gemini or parent keys to that service.
- Keep the current browser recording and interactive teacher/student playback working without this optional renderer.

No end-to-end browser or Manim render is certified by this initial pilot.
