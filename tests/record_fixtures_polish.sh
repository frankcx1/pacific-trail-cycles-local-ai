#!/bin/bash
# Re-record the replay fixtures: six scripted days plus two Custom Note days at Harbor & Path (a routine note that
# should produce no event, then a new disruption). Needs Qwen4 on :8081 and Chronos-3 on :8082.
# The previous recordings are copied to the folder given as $1 (default fixtures_prev2) first.
P=/d/chronos3_trial/pacific_trail_poc
PY=/d/chronos3_trial/.venv/Scripts/python.exe
cd $P
KEEP=${1:-fixtures_prev2}
mkdir -p $KEEP && cp fixtures/*.json $KEEP/
ROUTINE='Quiet close today. Swept the workshop, tidied the helmet wall and watered the plants. Nothing to report.'
DISRUPT='Heads up: the city is closing the street outside our shop for resurfacing next Monday and Tuesday. Expect far fewer walk-ins both days.'
PTC_FIXTURE_PRESETS="chaos||steering||whiteboard||promo||normal||normal||custom:B04_COASTAL:${ROUTINE}||custom:B04_COASTAL:${DISRUPT}" \
  $PY tests/capture_fixtures.py > logs/capture_fixtures_polish.log 2>&1
echo "[$(date +%FT%T)] capture exit $?"
tail -n 9 logs/capture_fixtures_polish.log
