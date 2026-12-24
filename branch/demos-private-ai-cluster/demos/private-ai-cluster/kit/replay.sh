#!/usr/bin/env bash
# Usage and exact artifact revisions are in README.md. Nothing is downloaded.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
: "${ENGINE:?Set ENGINE to the absolute path of llama-server b8245}"
: "${PLATFORM:?Set PLATFORM to the CPU and available core count}"
if ! "$ENGINE" --version 2>&1 | grep -F 'version: 8245 (d417bc43d)'; then
  echo 'The comparison requires llama.cpp b8245. See README.md for other releases.' >&2
  exit 2
fi
if [ "$#" -eq 0 ]; then set -- smol qwen qwen3 mistral; fi
out=${OUT:-$(mktemp -d)}
port=${PORT:-18761}
mkdir -p "$out"
echo "Saving to $out"
worker=
stop_worker() {
  if [ -n "$worker" ]; then
    kill "$worker" 2>/dev/null || true
    wait "$worker" || true
    worker=
  fi
}
trap stop_worker EXIT
trap 'exit 130' INT TERM
probe() {
  local name=$1 path=$2 digest=$3 quant=$4 ready=0
  local layout="one slot, 2048 context"
  local extra=() task=benchmark.py slots=1 context=2048 timeout=30 result=summary
  if [ -e "$out/$name.json" ] || [ -e "$out/$name.log" ]; then
    echo "Refusing to replace an existing $name run in $out" >&2
    exit 2
  fi
  printf '%s  %s\n' "$digest" "$path" | sha256sum -c -
  if [ "$name" = qwen3 ]; then
    extra=(--reasoning-budget 0 --chat-template-kwargs '{"enable_thinking":false}')
  elif [ "$name" = mistral ]; then
    extra=(--no-repack)
    timeout=90
    quant="$quant, weight repacking off"
  elif [ "$name" = load ]; then
    task=loadtest.py
    context=8192
    slots=4
    layout="4 slots, 8192 total context"
    result=measurements
  fi
  "$ENGINE" "${extra[@]}" -m "$path" --offline --host 127.0.0.1 --port "$port" -a "$name" \
    -t 4 -c "$context" -np "$slots" -ngl 0 --no-cache-prompt --cache-ram 0 --no-webui > "$out/$name.log" 2>&1 &
  worker=$!
  for i in {1..120}; do
    kill -0 "$worker"
    if curl -fs --max-time 2 --noproxy '*' "http://127.0.0.1:$port/health" >/dev/null; then
      ready=1
      break
    fi
    sleep 1
  done
  if [ "$ready" != 1 ] || ! kill -0 "$worker"; then
    echo "Worker failed to become ready. See $out/$name.log" >&2
    exit 1
  fi
  python3 -B "$task" --model "$name" --port "$port" --revision "sha256:$digest" --timeout "$timeout" \
    --platform "$PLATFORM / llama.cpp b8245 CPU $quant, 4 threads, $layout, prompt cache off" > "$out/$name.json"
  stop_worker
  python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]])' "$out/$name.json" "$result"
}
for name in "$@"; do
  case "$name" in
    smol) probe smol "${SMOL:?Set SMOL to the SmolLM2 GGUF file}" 48ab3034d0dd401fbc721eb1df3217902fee7dab9078992d66431f09b7750201 Q8_0 ;;
    qwen|load) probe "$name" "${QWEN:?Set QWEN to the Qwen2.5 GGUF file}" ca59ca7f13d0e15a8cfa77bd17e65d24f6844b554a7b6c12e07a5f89ff76844e Q8_0 ;;
    qwen3) probe qwen3 "${LARGE:?Set LARGE to the Qwen3 GGUF file}" d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785 'Q4_K_M, thinking off' ;;
    mistral) probe mistral "${REVIEW:?Set REVIEW to the Mistral Small GGUF file}" 6d670773c3908584349d41a5048d1472226b593c881fd394e8ac196c802e81e2 Q4_K_M ;;
    *) echo "Unknown model $name" >&2; exit 2 ;;
  esac
done
