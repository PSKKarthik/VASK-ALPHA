import io
import os
import re
import time
import json
from typing import Dict, Any, List

import requests
from flask import Flask, request, jsonify
from flask_cors import CORS
from bs4 import BeautifulSoup

# Optional YouTube transcript
try:
    from youtube_transcript_api import YouTubeTranscriptApi  # type: ignore
    YT_AVAILABLE = True
except Exception:
    YT_AVAILABLE = False

# PDF and OCR
try:
    import fitz  # PyMuPDF
except Exception:
    fitz = None

try:
    from PIL import Image
    import pytesseract
except Exception:
    Image = None
    pytesseract = None

# Optional LLM provider
OPENAI_AVAILABLE = False
try:
    from openai import OpenAI
    OPENAI_AVAILABLE = True
except Exception:
    OpenAI = None

app = Flask(__name__)
CORS(app)


@app.get("/api/health")
def health():
    return {"ok": True, "ts": int(time.time())}


def extract_text_from_url(url: str) -> str:
    try:
        resp = requests.get(url, timeout=15)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "lxml")
        # Remove script/style
        for tag in soup(["script", "style", "noscript"]):
            tag.extract()
        title = soup.title.string.strip() if soup.title and soup.title.string else ""
        text = " ".join(soup.get_text(" ").split())
        return (title + "\n\n" + text).strip()
    except Exception as e:
        return f"(Failed to fetch URL: {e})"


def extract_text_from_pdf(file_bytes: bytes) -> str:
    if fitz is None:
        return "(PDF extraction unavailable: PyMuPDF not installed)"
    try:
        text_parts: List[str] = []
        with fitz.open(stream=file_bytes, filetype="pdf") as doc:
            for page in doc:
                text_parts.append(page.get_text())
        return "\n".join(text_parts).strip()
    except Exception as e:
        return f"(Failed to parse PDF: {e})"


def extract_text_from_image(file_bytes: bytes) -> str:
    if Image is None or pytesseract is None:
        return "(OCR unavailable: Pillow/pytesseract not installed)"
    try:
        image = Image.open(io.BytesIO(file_bytes))
        text = pytesseract.image_to_string(image)
        return text.strip()
    except Exception as e:
        return f"(Failed to OCR image: {e})"


# Simple keyword-based fallback generator (mirrors front-end logic)
STOP = set('the and for that with this from have were their there about your into when what which will would could should than then them they been also such over under after before because while where who whom whose are was is be to of in on at by as it or an a'.split())


def keywords(text: str, k: int = 18) -> List[str]:
    """Extract top keywords; slightly larger set for richer distractors."""
    counts: Dict[str, int] = {}
    for w in re.sub(r"[^a-z0-9\s]", " ", (text or '').lower()).split():
        if not w or len(w) < 4 or w in STOP:
            continue
        counts[w] = counts.get(w, 0) + 1
    return [w for w, _ in sorted(counts.items(), key=lambda x: -x[1])[:k]]


def pick_sentence_containing(text: str, kw: str) -> str:
    sentences = re.split(r'(?<=[.!?])\s+', text or '')
    for s in sentences:
        if kw.lower() in s.lower():
            return s.strip()
    return (sentences[0].strip() if sentences else kw)

def make_stem(text: str, kw: str, level: str) -> str:
    base_sentence = pick_sentence_containing(text, kw)
    if level == 'easy':
        return f"In the context: '{base_sentence[:140]}', which term is referenced?"
    if level == 'medium':
        return f"Which concept best fits the described idea: '{base_sentence[:150]}'?"
    return f"Identify the key term central to: '{base_sentence[:160]}'"


def generate_local(text: str, easy: int, medium: int, hard: int) -> List[Dict[str, Any]]:
    """Context-aware local MCQ generator using sentences for stems."""
    import random
    total = easy + medium + hard
    kws = keywords(text, max(25, total + 8)) or ["topic"]

    def distractors(main: str) -> List[str]:
        pool = [w for w in kws if w != main]
        random.shuffle(pool)
        out: List[str] = []
        while len(out) < 3:
            if pool:
                cand = pool.pop()
                if cand not in out:
                    out.append(cand)
            else:
                out.append(f"Concept {chr(65+len(out))}")
        return out

    def make_mcq(kw: str, diff: str) -> Dict[str, Any]:
        opts = [kw] + distractors(kw)
        random.shuffle(opts)
        ans = opts.index(kw)
        stem = make_stem(text, kw, diff)
        return {
            "id": f"local-{diff}-{int(time.time()*1000)}-{random.randint(0,9999)}",
            "text": stem,
            "options": opts,
            "answer": ans,
            "difficulty": diff,
        }

    items: List[Dict[str, Any]] = []
    for _ in range(easy):
        items.append(make_mcq(random.choice(kws), "easy"))
    for _ in range(medium):
        items.append(make_mcq(random.choice(kws), "medium"))
    for _ in range(hard):
        items.append(make_mcq(random.choice(kws), "hard"))
    return items


def llm_generate(text: str, easy: int, medium: int, hard: int) -> List[Dict[str, Any]]:
    """Attempt LLM generation via OpenAI; fall back to local generator if unavailable."""
    if not OPENAI_AVAILABLE:
        return generate_local(text, easy, medium, hard)
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        return generate_local(text, easy, medium, hard)
    try:
        client = OpenAI(api_key=api_key)
        total = easy + medium + hard
        prompt = (
            "You are a question generator. Given the content below, generate "
            f"{total} multiple-choice questions (MCQs) distributed as: easy={easy}, medium={medium}, hard={hard}.\n"
            "Return JSON only in the shape {\"questions\":[{\"text\":string,\"options\":[string,string,string,string],\"answer\":number,\"difficulty\":\"easy|medium|hard\"}]} without any commentary.\n"
            "The 'answer' is the 0-based index of the correct option.\n"
            "Content:\n" + text[:8000]
        )
        # Use a capable model name if available in your account
        resp = client.chat.completions.create(
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
        )
        content = resp.choices[0].message.content.strip()
        data = json.loads(content)
        qs = data.get("questions", [])
        out: List[Dict[str, Any]] = []
        for i, q in enumerate(qs):
            t = str(q.get("text", "")).strip()
            d = str(q.get("difficulty", "easy")).lower()
            opts = q.get("options") or []
            ans = q.get("answer")
            if d not in ("easy", "medium", "hard"):
                d = "easy"
            if t and isinstance(opts, list) and len(opts) == 4 and isinstance(ans, int) and 0 <= ans < 4:
                out.append({
                    "id": f"llm-{i}-{int(time.time())}",
                    "text": t,
                    "options": opts,
                    "answer": ans,
                    "difficulty": d
                })
        if out:
            return out
        return generate_local(text, easy, medium, hard)
    except Exception:
        return generate_local(text, easy, medium, hard)


def extract_transcript_from_video(url: str) -> str:
    """Extract transcript from a YouTube URL if possible; fallback to URL text extraction."""
    if not url:
        return ""
    if not YT_AVAILABLE:
        return extract_text_from_url(url)
    # Attempt to parse YouTube video id
    vid_match = re.search(r'(?:v=|youtu.be/|youtube.com/shorts/)([A-Za-z0-9_-]{6,})', url)
    if not vid_match:
        return extract_text_from_url(url)
    vid = vid_match.group(1)
    try:
        transcript = YouTubeTranscriptApi.get_transcript(vid)
        text = " ".join([seg['text'] for seg in transcript])
        return text.strip()
    except Exception:
        return extract_text_from_url(url)


@app.post("/api/generate")
def generate():
    """Accepts JSON or multipart form.
    JSON: {
      "input_type": "prompt|text|word|url|image|pdf|video",
      "content": "...",  // for url/video/text/word/prompt
      "mode": "total|difficulty",
      "counts": {"total":10} or {"easy":5,"medium":5,"hard":5}
    }
    Multipart: fields same as JSON, plus one or more files under name 'files'.
    """
    try:
        if request.content_type and request.content_type.startswith("multipart/form-data"):
            input_type = request.form.get("input_type", "prompt")
            content = request.form.get("content", "")
            mode = request.form.get("mode", "total")
            counts_raw = request.form.get("counts", "")
            files = request.files.getlist("files")
        else:
            data = request.get_json(force=True, silent=True) or {}
            input_type = (data.get("input_type") or "prompt").lower()
            content = data.get("content") or ""
            mode = (data.get("mode") or "total").lower()
            counts_raw = data.get("counts")
            files = []

        # Build counts
        easy = medium = hard = 0
        if mode == "total":
            total = int((counts_raw or {}).get("total", 10))
            base, rem = total // 3, total % 3
            easy = base + (1 if rem > 0 else 0)
            medium = base + (1 if rem > 1 else 0)
            hard = base
        else:
            easy = int((counts_raw or {}).get("easy", 0))
            medium = int((counts_raw or {}).get("medium", 0))
            hard = int((counts_raw or {}).get("hard", 0))

        # Clamp non-negative
        easy = max(0, easy); medium = max(0, medium); hard = max(0, hard)
        if easy + medium + hard == 0:
            easy = 1  # ensure at least one question

        # Extract text depending on input type
        text = content or ""
        if input_type == "url" and content:
            text = extract_text_from_url(content)
        elif input_type == "video" and content:
            text = extract_transcript_from_video(content)
        elif input_type == "pdf" and files:
            text = extract_text_from_pdf(files[0].read())
        elif input_type == "image" and files:
            text = extract_text_from_image(files[0].read())
        # else for prompt/text/word, use content as-is

        # If extraction produced very little, append original content hint
        if len(text.strip()) < 40 and content and content not in text:
            text = (text + "\n" + content).strip()

        # Generate via LLM with fallback
        questions = llm_generate(text, easy, medium, hard)
        return jsonify({
            "ok": True,
            "source": {"type": input_type, "summary": (text[:200] + ("…" if len(text) > 200 else ""))},
            "questions": questions
        })
    except Exception as e:
        return jsonify({"ok": False, "error": str(e)}), 400


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)
