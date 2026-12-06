## Verdict

A stated percentage does come through on a higher-volume series. The note "Spring commuter promo runs next Saturday
and Sunday, June 20-21. The last two promo weekends lifted our commuter e-bike sales roughly 40%" was given to
Downtown three times at `low`. All three runs placed one positive level shift on exactly that weekend, and Chronos-3
moved Downtown commuter e-bikes from 15 and 5 to 18 and 10 on the Saturday and Sunday: 20 units becomes 28, a lift of
40%, with the other twelve days within 3% of unsteered.

So the earlier demo-fleet result (a stated 50-60% that arrives as +11% to +22%) is about the series, not the
translator: Trailhead gravel sells 1 to 5 a day, Downtown commuter e-bikes 5 to 17.

Latency for the same note was 4, 15 and 93 seconds. The 93-second run thought for about 8,000 tokens and still gave
the same answer as the 4-second run. That long tail is what the thinking cap tested in
`docs/translator_bench_qwen4_low_budget2000.md` is meant to remove.

## Recommendation

Use this promo note (Downtown, commuter e-bikes) for the upward-bend beat in the video, and keep the Trailhead
demo-fleet note in the test suite as the honest counter-example. Nothing in Amazon's prompt was changed.
