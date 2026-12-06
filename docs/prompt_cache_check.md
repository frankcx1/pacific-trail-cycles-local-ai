# Prompt cache check: does the translator prompt survive short calls in between?

Run 2026-12-05 09:00. Raw data: `docs/prompt_cache_check.json`. Script: `tests/prompt_cache_check.py`.

**Yes.** llama-server (b13001) keeps prompt caching on by default and also keeps recently used prompts in host RAM
(`--cache-ram`, default 8,192 MiB). After one short JSON call, and again after three, the next translator call read
only 4 tokens fresh and took the other 20,061 from cache, in about a tenth of a second. Nothing had to be configured.

| Step | Call | Prompt tokens read fresh | Prompt tokens from cache | Prompt read time |
|---|---|---|---|---|
| 1 | translator (same prompt as the bench before it) | 1,827 | 18,238 | 964 ms |
| 2 | translator again | 4 | 20,061 | 124 ms |
| 3 | short JSON parse | 507 | 0 | 402 ms |
| 4 | translator after ONE short call | 4 | 20,061 | 130 ms |
| 5 to 7 | three short JSON parses | 377 to 502 | 0 to 126 | 289 to 356 ms |
| 8 | translator after THREE short calls | 4 | 20,061 | 80 ms |

What this means for the pipeline:

- Amazon's translator prompt is about 20,100 tokens per call (18,238 of it identical for every note). Read cold it
  costs about 5 seconds; once cached it costs about 0.1 to 1 second.
- Translation time is therefore almost all output: Qwen4 writes at about 92 tokens/sec, and a street-fair translation
  is 1,500 to 4,000 tokens of thinking and JSON.
- The short parse calls all returned valid JSON with thinking off, in 3.8 to 4.9 seconds each.
- Changing the reasoning effort changes the first line of the prompt, so a different effort level does not share
  this cache. Keeping translation on one effort (`low`) keeps the cache warm.
