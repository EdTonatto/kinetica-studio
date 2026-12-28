#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
for c in node npm ffmpeg ffprobe; do command -v "$c" >/dev/null || { echo "Instale gratuitamente $c antes de continuar."; exit 1; }; done
node -e "if(+process.versions.node.split('.')[0]<22)process.exit(1)"
npm install --no-audit --no-fund
npx playwright install chromium
if [ ! -e config.json ]; then
  umask 077
  cp config.example.json config.json
  echo "Edite $PWD/config.json: URL, WORKER_TOKEN, token de biblioteca aleatorio e pasta local."
fi
echo "Inicie com npm start. Nenhum serviço em nuvem é instalado automaticamente."
