## Verdict

At `low`, the two cases where a wrong answer would be silent held every time: the routine note gave an empty
statement list in 5 of 5 runs, and the swapped-branch control gave no statements in 5 of 5. The street fair was
placed on Tuesday to Thursday in 5 of 5 runs. All 20 first replies were accepted by Amazon's reader; no retries.

Two things did vary or fall short, and both matter for how the demo is narrated:

- **The size of the street-fair drop is not stable.** Four runs put Downtown e-bikes at about 54% to 61% of
  unsteered on the fair days (14 a day down to 7 or 8); one run put them at 15% (down to 1 to 3 a day). The note says
  only "drop sharply", so the translator has to pick a size, and it picked "0.21 to 0.25 of the context range" four
  times and "0.43" once. The window and direction are dependable; the depth is a judgment that changes run to run.
- **The quantified demo-fleet note under-delivers every time: 0 of 5.** It was always placed on the right weekend,
  but Qwen4 converted "roughly 50-60%" into "a height about 0.12 of the context range" in all five runs, and
  Chronos-3 then added one unit on the Saturday only (5, 4 becomes 6, 4: +11%). In the single-pass bench the same
  note at `low` was written as "about 56% of its recent level" and moved +22%. Either way the lift is well short of
  what the manager stated. This is a low-volume series with whole-number medians, where a 55% lift is two or three
  bikes; the demo should not claim that a stated percentage comes through at face value.
- **Latency varies a lot for the same note:** the street fair took 13 to 63 seconds across five runs, depending on
  how long Qwen4 thought. No-op notes took 3 to 6 seconds every time.

## Recommendation

- `reasoning_effort = "low"` is safe to lock in for translation on the evidence here: restraint and the control were
  10 of 10.
- For the recorded demo, the street-fair moment is dependable (right days, clear bend). To avoid recording an
  unusually deep take, the UI can keep the translated statements once made, so a re-run of the same day re-forecasts
  without a new LLM call; Amazon's library supports saving and reloading them.
- The demo-fleet beat should be told as "the note moved the right weekend up", not "by 55%", unless a higher-volume
  category is used for that beat. Worth a quick test before recording: the same note on Trailhead commuter e-bikes or
  service work, where 55% is several units.
