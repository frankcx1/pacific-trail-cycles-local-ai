#!/bin/bash
# Starts Qwen4-35B-A3B (official weights, our Q4_K_M conversion) with its image projector on GPU 1, port 8081.
# Paths are ours; override them with the variables below. About 23 GB of VRAM at this context size.
#   QWEN4_GGUF     first part of the model file
#   QWEN4_MMPROJ   the image projector
#   LLAMA_SERVER   llama.cpp's llama-server (we used build b13001)
#   QWEN_CTX       context size (default 40960)
QWEN4_GGUF=${QWEN4_GGUF:-'C:\Models\Qwen4-35B-A3B-official-selfconv-q4km\Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf'}
QWEN4_MMPROJ=${QWEN4_MMPROJ:-'D:\chronos3_trial\models\qwen4_mmproj\mmproj-Qwen4-35B-A3B-Q8_0.gguf'}
LLAMA_SERVER=${LLAMA_SERVER:-/c/llama-cpp-b13001/llama-server.exe}
CUDA_DEVICE_ORDER=PCI_BUS_ID CUDA_VISIBLE_DEVICES=${QWEN_GPU:-1} "$LLAMA_SERVER" \
  -m "$QWEN4_GGUF" --mmproj "$QWEN4_MMPROJ" \
  -a qwen4-35b-a3b -ngl 99 -c ${QWEN_CTX:-40960} -np 1 --host 127.0.0.1 --port 8081 --jinja --fit off \
  --temp 1.0 --top-p 0.95 --top-k 20
