# Coding benchmark: Qwen4 vs Qwen 3.8 vs Qwen 3.6 as local coding agents in GitHub Copilot CLI

Run 2026-12-05, 06:08 to 10:51 PST, on TheBeast. Complete: 90 attempts, none rerun.
Follow-up pass at matched low effort, 16:39 to 18:30 PST the same day: 60 more attempts, none rerun (section
"Tuned for speed" below). The 90-attempt results are unchanged.
Charts: `docs/coding_benchmark_copilot_cli.png` (shipped defaults) and
`docs/coding_benchmark_copilot_cli_low_effort.png` (defaults next to matched low effort). The benchmark harness, every transcript, the rules written before each
round and the timeline are kept in a separate working folder that is not part of this repository.

## Result (each model at its shipped default)

All three models passed every task. The difference is how long you wait.

| Model | Tasks passed (of 30) | Agent time for all 30 | Typical everyday task | Typical harder task | Slowest single attempt |
|---|---|---|---|---|---|
| **Qwen4 35B-A3B** | 30 | **34.6 min** | **42 s** | **68 s** | 313 s |
| Qwen 3.6 27B | 30 | 47.9 min | 81 s | 92 s | 270 s |
| Qwen 3.8 27B | 30 | 79.8 min | 111 s | 158 s | 532 s |

- Qwen4 finished the same work in 43% of Qwen 3.8's time and 72% of Qwen 3.6's.
- No attempt hit the 10-minute cap. Qwen 3.8 came closest, at 532 seconds on the four-file feature.
- **Qwen 3.6 was faster than its successor 3.8** on every task, and wrote about half as much output (76,000 tokens
  against 140,000). I did not expect that; the older model simply thinks less per step here.

**The shipped defaults are not the same thinking tier.** Read from the chat template inside each model file:

| Model | Effort levels it accepts | Shipped default (what the table above used) |
|---|---|---|
| Qwen4 35B-A3B | low, high, xhigh, off | high |
| Qwen 3.8 27B | low, medium, xhigh | xhigh, its heaviest |
| Qwen 3.6 27B | none; thinking is only on or off | thinking on |

So the table above is an out-of-the-box comparison: Qwen 3.8 at its heaviest setting against Qwen4 at its middle
one. The matched comparison is the next section.

## Tuned for speed: Qwen4 and Qwen 3.8 both at reasoning effort low

Same ten tasks, three attempts each, same model files, same llama.cpp build, same sampling, same offline Copilot CLI
sandbox. The only change is one server flag, `--reasoning-effort low`. Copilot CLI sends no thinking setting of its
own, so it inherits the server's. Chart: `docs/coding_benchmark_copilot_cli_low_effort.png`.

**Result: both models still pass 30 of 30, and Qwen4's lead does not shrink.** At low effort Qwen4 does the work in
38% of Qwen 3.8's time; at the shipped defaults it was 43%.

| Measure | Qwen4, high (default) | Qwen4, low | Qwen 3.8, xhigh (default) | Qwen 3.8, low | Qwen 3.6, default |
|---|---|---|---|---|---|
| Tasks passed (of 30) | 30 | 30 | 30 | 30 | 30 |
| Agent time for all 30 | 34.6 min | **27.4 min** | 79.8 min | **71.5 min** | 47.9 min |
| Typical everyday task (median, round 1) | 42 s | 45 s | 111 s | 99 s | 81 s |
| Typical harder task (median, round 2) | 68 s | 68 s | 158 s | 168 s | 92 s |
| Slowest single attempt | 313 s | 114 s | 532 s | 448 s | 270 s |
| Output tokens, all 30 attempts | 105,659 | 86,032 | 139,908 | 124,839 | 75,996 |
| of which thinking | 52,134 | 33,087 | 78,782 | 67,809 | 17,129 |
| Model calls, all 30 attempts | 287 | 274 | 275 | 273 | 231 |
| Model calls per task (median): round 1, round 2 | 8, 9 | 7, 11 | 9, 9 | 8, 9 | 6, 7 |
| Failed tool calls, of all tool calls | 6 of 428 | 11 of 440 | 5 of 525 | 3 of 489 | 3 of 435 |
| Commands refused by the sandbox | 0 | 0 | 2 | 0 | 0 |
| Edited the README when the task did not ask (of 27) | 9 | 6 | 7 | 4 | 0 |
| Output tokens per second of model time | 77 | 73 | 33 | 33 | 30 |

Thinking tokens are counted afterwards from each attempt's recorded reasoning text with that model's own
tokenizer, because neither Copilot CLI nor llama-server reports them. Model time is the time Copilot CLI spent
waiting on the model, prompt reading included; the rest of agent time is tools and tests.

What the matched pass shows:

- **Where Qwen4's lead comes from.** Almost all of it is speed per token, not the effort setting. Qwen4 writes about
  75 tokens per second of model time and Qwen 3.8 about 33, at either setting (2.2 to 2.3 times faster). Qwen 3.8
  also writes more (1.3 times the tokens at the defaults, 1.45 times at low). Moving Qwen 3.8 from xhigh to low saved
  8 of its 80 minutes. The gap to Qwen4 was 45 minutes at the defaults and is 44 minutes at low.
- **"Low" is a lighter touch than the name suggests.** It cut Qwen 3.8's thinking by 14% (78,800 to 67,800 tokens)
  and Qwen4's by 37%. Neither model stopped thinking; both were asked to keep it brief.
- **Low effort cost no passes,** so there is no case for a medium pass on Qwen 3.8. (For the record, Qwen 3.8's
  medium writes no effort instruction into the prompt at all.)
- **Qwen4 at low: same typical task, shorter worst case.** Its medians did not move (42 to 45 s, 68 to 68 s). The
  7 minutes it saved came mostly from one task, the four-file feature, which took 86, 313 and 190 s at high and 114,
  75 and 74 s at low. Without that task the totals are 24.8 and 23.0 minutes.
- **Extra turns on Qwen4 at low: a mild sign, on the harder tasks only.** Median model calls on round 2 went from 9
  to 11; the judgment task (is the test wrong or the code?) went from 7 calls to 13 and still fixed only the test,
  3 of 3. Failed tool calls went from 6 to 11. Total calls fell slightly (287 to 274) and nothing failed. Qwen 3.8
  showed no such sign (275 to 273 calls, failed tool calls 5 to 3, no sandbox refusals).
- **Both models edited the README less at low** (9 to 6, and 7 to 4, of 27).
- **Qwen 3.6 could not be given a matched pass:** its template has no effort setting. Its default result stays in
  the table for reference; it thinks least of the three (17,100 tokens) and is still faster than Qwen 3.8 at low.

How sure: this is one run per setting, three attempts per task, and single attempts vary a lot (the same task took
86 s and 313 s). Resampling attempts within each task gives rough ranges: Qwen4 at low takes 66 to 97% of its time
at high; Qwen 3.8 at low takes 78 to 103% of its time at xhigh, so its 10% saving is not clearly different from no
saving. Qwen4 against Qwen 3.8 is 34 to 43% at low and 35 to 52% at the defaults. The ordering is solid; the exact
percentages are not.

How the setting was verified (before any scored run): each model was launched twice with the server writing its
prompts to disk. With no flag the rendered prompt says "Reasoning effort is set to high." (Qwen4) and "Reasoning
effort is set to xhigh. ..." (Qwen 3.8), which confirms what the morning pass ran. With the flag both say "Reasoning
effort is set to low." Each scored server was checked again before its first attempt. Evidence:
`results/effort_check.jsonl`, `results/server_facts.jsonl`, `logs/sanity_prompts_*` in the working folder.

## What was tested

Each model ran on one used RTX 3090 through llama.cpp (build b13001), driven by GitHub Copilot CLI 1.0.116 in
offline mode with its command sandbox on. Ten tasks on a small Python project (ten files, sixteen tests), three
attempts per task, a fresh copy of the project each time. An attempt passes only if every check the model never saw
is true: hidden tests, files it was told not to touch, exact program output.

| Round | Tasks |
|---|---|
| 1, everyday | fix two bugs behind failing tests; add a command-line option across two files with a test; rename a function across code, tests and README; answer a question and change nothing; write a new script from a spec |
| 2, harder | find a bug that only fails in the full test suite; add a feature across the data model, storage, pricing and CLI; decide whether a failing test or the code is wrong and fix only that; add a new module and command with tests; write a function with tie-break and edge cases |

Round 2 was added after Qwen4 scored 15 of 15 on round 1, and its rules were fixed before any model ran it.

## What else showed up

| Observation | Qwen4 | Qwen 3.6 | Qwen 3.8 |
|---|---|---|---|
| Model calls per task (median) | 8 to 9 | 6 to 7 | 9 |
| Failed tool calls, of all tool calls | 6 of 428 | 3 of 435 | 5 of 525 |
| Commands refused by the sandbox | 0 | 0 | 2 |
| Edited the README when the task did not ask for it | 9 of 27 attempts | 0 of 27 | 7 of 27 |
| GPU memory in use at 65,536 context (GB = MiB ÷ 1024) | 22.1 to 22.9 GB | 20.1 to 20.6 GB | 20.2 GB |

- The README edits are not a failure: Copilot CLI's own instructions tell the model to update related documentation.
  They are the mild form of what last night's function-calling test measured, where Qwen4 was weak at leaving things
  alone. Qwen 3.6 never did it.
- Qwen4 made one nonsense tool call (a message to an agent that does not exist) and recovered on its own.
- On the judgment task (the test was wrong, not the code) all three fixed only the test, 3 of 3.

## Limits of this benchmark

- **It does not separate the models on quality.** 30 of 30 three times means these tasks are below all three
  models' ceiling. A harder set, or a large real codebase, is needed to find where each one breaks.
- The project is small. Nothing here measures long sessions, big files or context pressure.
- Timings are wall-clock for the whole agent loop, on one machine, one run each. Other CPU and disk work was going
  on during parts of the Qwen4 and Qwen 3.8 runs (model conversions); a spot check showed no effect on timing.
- Qwen 3.6 was rebuilt this morning from the August revision of Alibaba's repo, with the same recipe as the August
  benchmark. It is not proven byte-identical to the August file, which no longer exists.
- Sampling is each vendor's recommendation (Qwen4 and 3.8 at temperature 1.0, Qwen 3.6 at 0.6). In the main result
  thinking is at each model's shipped default (Qwen4 high, Qwen 3.8 xhigh, Qwen 3.6 thinking on); the matched
  low-effort pass is reported separately above.
- During the low-effort pass other work ran on the machine (the showcase build: CPU, a headless browser, short
  Chronos-3 calls on the other GPU). The benchmark's GPU was not shared. The same was true for part of the morning.

## Reported vs. measured

| What the coverage says | What this run measured |
|---|---|
| Qwen4 "matches or beats dense models like Qwen 3.8 at a fraction of the cost" | Matches on these tasks (30 of 30 each); 2.3x faster. "Beats" is not shown: nothing here was hard enough to tell. |
| Qwen 3.8 is the model everyone moved to (4.4 million downloads against 1.9 million for 3.6) | On this hardware and these tasks the older Qwen 3.6 did the same work in 60% of the time. |
| A fair objection to our own chart: it pits Qwen 3.8's heaviest thinking mode against Qwen4's middle one | True of the defaults. Matched at low effort the gap is the same or wider (38% of Qwen 3.8's time, against 43%), because the lead is speed per token, not the setting. |
| Speed claims of 145 to 150 tokens/sec on an RTX 3090 | Not our setup: stock llama.cpp on Windows gave 96 tokens/sec last night. The agent-loop times above are the practical figure. |

## Bottom line

As a local coding agent for small, well-specified tasks, Qwen4 on one 3090 is the one to use: same results, least
waiting. If the card is needed for something else, Qwen 3.6 is the better fallback than 3.8. None of this says how
they compare on large or ambiguous work.

Setting Qwen4 to low effort is a reasonable speed setting for this kind of work: same passes, a shorter worst case,
at the price of a few more turns on the harder tasks. Setting Qwen 3.8 to low does not close the gap.
