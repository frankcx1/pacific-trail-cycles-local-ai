"""Word timestamps for the voiceover, with a Whisper model that is already on this machine.

    python transcribe.py <audio> <out.json>

Runs faster-whisper large-v3 from the local Hugging Face cache, on the CPU, offline. Nothing is downloaded and nothing
leaves the machine: if the package or the cached weights are missing it fails with a message instead of fetching them.
"""
import json
import os
import sys

# never reach for the network, never touch GPU 1 (the CPU is used; this is a second lock on the door)
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ.setdefault("CUDA_DEVICE_ORDER", "PCI_BUS_ID")
os.environ["CUDA_VISIBLE_DEVICES"] = "0"

audio, out = sys.argv[1], sys.argv[2]
MODEL = os.environ.get("WHISPER_MODEL", "large-v3")

try:
    from faster_whisper import WhisperModel
except Exception as e:  # noqa: BLE001
    sys.exit(f"faster_whisper is not installed in this Python ({sys.executable}): {e}")

try:
    model = WhisperModel(MODEL, device="cpu", compute_type="int8", cpu_threads=int(os.environ.get("WHISPER_THREADS", "8")), local_files_only=True)
except Exception as e:  # noqa: BLE001
    sys.exit(f"the faster-whisper '{MODEL}' weights are not in the local cache, and they are not downloaded here: {e}")

# The names she is likely to say, so the recogniser spells what it hears the way they are written (it is a hint, not a script)
PROMPT = "Qwen4, Chronos-3, RTX 3090, TheBeast, Pacific Trail Cycles, AWS Bedrock, GitHub Copilot CLI, Alibaba, Amazon, Surface Laptop Ultra, RTX Spark, llama.cpp."
segments, info = model.transcribe(audio, language="en", beam_size=5, word_timestamps=True, vad_filter=False, initial_prompt=PROMPT, condition_on_previous_text=True)

result = {"model": f"faster-whisper {MODEL} (CPU, int8, local cache, offline)", "duration": info.duration, "language": info.language, "segments": []}
for s in segments:
    result["segments"].append({
        "start": round(s.start, 3), "end": round(s.end, 3), "text": s.text.strip(), "avg_logprob": round(s.avg_logprob, 3), "no_speech_prob": round(s.no_speech_prob, 3),
        "words": [{"start": round(w.start, 3), "end": round(w.end, 3), "word": w.word.strip(), "p": round(w.probability, 3)} for w in (s.words or [])],
    })
with open(out, "w", encoding="utf-8") as f:
    json.dump(result, f, ensure_ascii=False, indent=1)
print(f"{len(result['segments'])} segments, {sum(len(s['words']) for s in result['segments'])} words, {info.duration:.2f} s")
