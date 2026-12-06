#!/bin/bash
# Record the replay fixtures and keep the take only if every beat the demo relies on is actually in it
# (tests/check_fixture_beats.py). A rejected take is kept, with the reason, in fixtures_takes/<name>/ so the record of
# what was discarded stays honest. Usage: record_until_beats_hold.sh [max_takes=4]
P=/d/chronos3_trial/pacific_trail_poc
PY=/d/chronos3_trial/.venv/Scripts/python.exe
cd $P
MAX=${1:-4}
mkdir -p fixtures_takes
for n in $(seq 1 $MAX); do
  stamp=$(date +%H%M)
  echo "[$(date +%FT%T)] take $n: recording"
  bash tests/record_fixtures_polish.sh fixtures_takes/_before_take_${stamp} > logs/record_take_${stamp}.log 2>&1
  $PY tests/check_fixture_beats.py > logs/beats_take_${stamp}.log 2>&1
  rc=$?
  grep -E "MISSING|ALL BEATS|NOT ALL" logs/beats_take_${stamp}.log | cut -c1-260
  if [ $rc -eq 0 ]; then
    echo "[$(date +%FT%T)] take $n ACCEPTED (recorded ${stamp})"
    cp logs/beats_take_${stamp}.log fixtures/_beats_check.txt
    exit 0
  fi
  mkdir -p fixtures_takes/take_${stamp}_rejected
  cp fixtures/*.json logs/beats_take_${stamp}.log fixtures_takes/take_${stamp}_rejected/
  echo "[$(date +%FT%T)] take $n rejected, kept in fixtures_takes/take_${stamp}_rejected"
done
echo "[$(date +%FT%T)] no take passed in $MAX tries"
exit 1
