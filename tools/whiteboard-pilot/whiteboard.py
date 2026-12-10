"""Offline SciMentra pilot: source preparation and MP4 export.
Run on a trusted academic workstation, not inside Cloudflare Workers.
"""
import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path


def executable(name):
    found = shutil.which(name)
    if not found:
        raise ValueError(f"Install {name} before using this command.")
    return found


def output_path(path, suffix):
    path = Path(path).resolve()
    if path.suffix.lower() != suffix:
        raise ValueError(f"Output must end in {suffix}.")
    if path.exists():
        raise ValueError("Output already exists; choose a different name.")
    if not path.parent.is_dir():
        raise ValueError("Output directory does not exist.")
    return path


def pdf_source(pdf, first, last, out):
    pdf = Path(pdf).resolve(strict=True)
    if pdf.suffix.lower() != ".pdf" or pdf.stat().st_size > 25 * 1024 * 1024:
        raise ValueError("Select a PDF no larger than 25 MiB.")
    if not 1 <= first <= last or last - first >= 20:
        raise ValueError("Select a range of at most 20 pages.")
    out = output_path(out, ".json")
    result = subprocess.run(
        [executable("pdftotext"), "-f", str(first), "-l", str(last),
         "-layout", "-enc", "UTF-8", str(pdf), "-"],
        capture_output=True, check=True, timeout=60,
    )
    pages = result.stdout.decode("utf-8").split("\f")
    if pages and not pages[-1].strip():
        pages.pop()
    if len(pages) != last - first + 1:
        raise ValueError("Requested PDF page range could not be extracted.")
    if any(not text.strip() for text in pages):
        raise ValueError("At least one page has no extractable text; review or OCR it first.")
    if sum(map(len, pages)) > 60000:
        raise ValueError("Select fewer pages for a smaller source packet.")
    source = {
        "schema": "scimentra-textbook-source-v1",
        "title": pdf.stem,
        "pages": [{"page": first + i, "text": text.strip()}
                  for i, text in enumerate(pages)],
        "requiresReview": True,
    }
    with out.open("x", encoding="utf-8") as file:
        json.dump(source, file, ensure_ascii=False, indent=2)
        file.write("\n")
    return out


def mp4(video, out, narration=None):
    video = Path(video).resolve(strict=True)
    out = output_path(out, ".mp4")
    ffmpeg = executable("ffmpeg")
    ffprobe = executable("ffprobe")
    inputs = ["-i", str(video)]
    if narration:
        inputs += ["-i", str(Path(narration).resolve(strict=True))]
    audio_map = "1:a:0" if narration else "0:a:0"
    # Requiring an audio stream prevents accidentally exporting a silent class.
    # Optional replacement audio is bounded by the video duration.
    with tempfile.TemporaryDirectory(dir=out.parent) as directory:
        tmp = Path(directory) / "lesson.mp4"
        command = [ffmpeg, "-nostdin", "-v", "error", *inputs,
                   "-map", "0:v:0", "-map", audio_map,
                   "-c:v", "libx264", "-preset", "medium", "-crf", "20",
                   "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
                   "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
                   "-movflags", "+faststart"]
        if narration:
            # Replacement audio is optional and must already be aligned to the clip.
            # Pad audio if necessary; do not make unverified timing claims.
            command += ["-af", "apad", "-shortest"]
        subprocess.run([*command, str(tmp)], check=True, timeout=3600)
        probe = subprocess.run([ffprobe, "-v", "error", "-show_streams",
                                "-of", "json", str(tmp)],
                               capture_output=True, check=True, timeout=30)
        streams = json.loads(probe.stdout)["streams"]
        if not any(s.get("codec_name") == "h264" and s.get("codec_type") == "video" for s in streams):
            raise ValueError("MP4 validation failed: no H.264 video.")
        if not any(s.get("codec_name") == "aac" and s.get("codec_type") == "audio" for s in streams):
            raise ValueError("MP4 validation failed: no AAC audio.")
        with out.open("xb") as target, tmp.open("rb") as source:
            shutil.copyfileobj(source, target)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    source = commands.add_parser("pdf-source", help="Extract selected textbook pages")
    source.add_argument("pdf")
    source.add_argument("output")
    source.add_argument("--first", type=int, required=True)
    source.add_argument("--last", type=int, required=True)
    export = commands.add_parser("mp4", help="Convert a saved board recording")
    export.add_argument("video")
    export.add_argument("output")
    export.add_argument("--narration", help="Optional already-synchronised audio file")
    args = parser.parse_args()
    try:
        if args.command == "pdf-source":
            print(pdf_source(args.pdf, args.first, args.last, args.output))
        else:
            print(mp4(args.video, args.output, args.narration))
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"Whiteboard pilot: {exc}\n")


if __name__ == "__main__":
    main()
