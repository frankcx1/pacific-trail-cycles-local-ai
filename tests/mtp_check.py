"""MTP speculative decoding check for Qwen4 on GPU 1: same prompts, same settings, with and without the drafter.

For each configuration it starts its own llama-server (port 8083, context 32,768, no image projector), runs
  (a) the street-fair translation through the real translator path (Amazon's prompt, tool call, effort low,
      2,000-token thinking cap, temperature 0 so the three repeats are comparable), and
  (b) a plain 400-token answer with thinking off,
three times each, and records the server's own timings. GPU 1 must be free.
"""
import datetime as dt, json, os, shutil, statistics as st, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "backend"))
os.environ["PTC_DB"] = os.path.join(ROOT, "data", "mtp_check.db")
shutil.copyfile(os.path.join(ROOT, "data", "pristine.db"), os.environ["PTC_DB"])
import httpx, db, frames, orchestrator
SRV = r"C:\llama-cpp-b13001\llama-server.exe"
MODEL = r"C:\Models\Qwen4-35B-A3B-official-selfconv-q4km\Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf"
MTP = r"D:\bench_staging\Qwen4-35B-A3B-selfconv\mtp-Qwen4-35B-A3B-Q4_0.gguf"   # our own conversion of the official drafter
PORT = 8083
CONFIGS = [("no drafter (how the showcase runs today)", []),
           ("MTP drafter, up to 2 draft tokens", ["--spec-type", "draft-mtp", "-md", MTP, "-ngld", "99", "--spec-draft-n-max", "2"]),
           ("MTP drafter, up to 1 draft token", ["--spec-type", "draft-mtp", "-md", MTP, "-ngld", "99", "--spec-draft-n-max", "1"]),
           ("MTP drafter, up to 3 draft tokens (llama.cpp default)", ["--spec-type", "draft-mtp", "-md", MTP, "-ngld", "99", "--spec-draft-n-max", "3"])]
con = db.connect(); day = db.get_meta(con, "sim_date")
rows, fut = frames.past_rows(con, day), frames.future_rows(con, day)
NOTE = {"B01_DOWNTOWN": {"about_this_series": orchestrator.about_series("B01_DOWNTOWN"),
                         "manager_note": "Street fair closes our main parking lot next Tuesday through Thursday; expect foot traffic to drop sharply until Friday."}}
def gpu1():
    return int(subprocess.check_output(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"], text=True).split()[1])
out = {"when": time.strftime("%Y-%m-%dT%H:%M:%S"), "model_file": MODEL, "drafter_file": MTP, "configs": []}
for name, extra in CONFIGS:
    args = [SRV, "-m", MODEL, "-a", "qwen4-35b-a3b", "-ngl", "99", "-c", "32768", "-np", "1", "--host", "127.0.0.1", "--port", str(PORT),
            "--jinja", "--fit", "off", "--temp", "1.0", "--top-p", "0.95", "--top-k", "20"] + extra
    logp = os.path.join(ROOT, "logs", f"mtp_check_{len(out['configs'])}.log")
    p = subprocess.Popen(args, stdout=open(logp, "w"), stderr=subprocess.STDOUT, env=dict(os.environ, CUDA_DEVICE_ORDER="PCI_BUS_ID", CUDA_VISIBLE_DEVICES="1"))
    rec = {"config": name, "flags": " ".join(extra) or "(none)", "translate": [], "plain": []}
    try:
        ok = False
        for _ in range(150):
            if p.poll() is not None: break
            try:
                if httpx.get(f"http://127.0.0.1:{PORT}/health", timeout=2).json().get("status") == "ok": ok = True; break
            except Exception: pass
            time.sleep(2)
        if not ok:
            rec["error"] = "server did not start: " + open(logp, errors="replace").read()[-400:]
            out["configs"].append(rec); print(name, "FAILED TO START", flush=True); continue
        time.sleep(2); rec["gpu1_used_mib"] = gpu1()
        ch = httpx.Client(timeout=900)
        for i in range(4):          # first call is a warm-up (reads the 20,000-token prompt cold) and is not counted
            r = ch.post("http://127.0.0.1:8082/translate", json={"rows": rows, "future": fut, "notes": NOTE, "reasoning_effort": "low",
                        "thinking_budget_tokens": 2000, "temperature": 0.0, "qwen_url": f"http://127.0.0.1:{PORT}/v1"}).json()
            c = r["calls"][0]; t = c["timings"]
            if i: rec["translate"].append({"wall_s": round(r["ms"] / 1000, 2), "tokens": t["predicted_n"], "tok_per_s": round(t["predicted_per_second"], 1),
                                           "kept": c.get("kept_statements"), "draft_n": t.get("draft_n"), "draft_n_accepted": t.get("draft_n_accepted")})
        for i in range(4):
            t0 = time.perf_counter()
            d = ch.post(f"http://127.0.0.1:{PORT}/v1/chat/completions", json={"model": "qwen4-35b-a3b", "max_tokens": 400, "temperature": 0.0,
                        "chat_template_kwargs": {"enable_thinking": False},
                        "messages": [{"role": "user", "content": "Explain in plain language how a bicycle derailleur shifts gears, for a new shop employee."}]}).json()
            t = d["timings"]
            if i: rec["plain"].append({"wall_s": round(time.perf_counter() - t0, 2), "tokens": t["predicted_n"], "tok_per_s": round(t["predicted_per_second"], 1),
                                       "draft_n": t.get("draft_n"), "draft_n_accepted": t.get("draft_n_accepted")})
        for k in ("translate", "plain"):
            rec[k + "_median_tok_per_s"] = st.median(x["tok_per_s"] for x in rec[k]); rec[k + "_median_wall_s"] = st.median(x["wall_s"] for x in rec[k])
        print(name, "| GPU1", rec["gpu1_used_mib"], "MiB | translate", rec["translate_median_tok_per_s"], "tok/s", rec["translate_median_wall_s"], "s | plain",
              rec["plain_median_tok_per_s"], "tok/s | draft accepted", [(x.get("draft_n_accepted"), x.get("draft_n")) for x in rec["translate"]], flush=True)
    finally:
        p.terminate()
        try: p.wait(timeout=30)
        except Exception: p.kill()
        time.sleep(6)
    out["configs"].append(rec)
json.dump(out, open(os.path.join(ROOT, "docs", "mtp_check.json"), "w"), indent=1)
