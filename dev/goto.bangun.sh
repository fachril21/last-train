#!/bin/sh
# Bangun ke folder sementara lalu layani di port 5191, supaya foto tidak terputus saat file berubah.
OUT="${1:?folder}"; npx vite build --outDir "$OUT" --emptyOutDir 2>&1 | grep -E "error|Error|js |css " 
curl -sI http://127.0.0.1:5191/ > /dev/null || (npx vite preview --host 127.0.0.1 --port 5191 --strictPort --outDir "$OUT" > /dev/null 2>&1 &)
sleep 2
