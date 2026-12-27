# Kinetica Studio
Estúdio web buildless para vídeos verticais de simulações determinísticas.

## Executar localmente
Sirva o diretório que contém `index.html` com um servidor HTTP estático: no repositório GitHub, use `python -m http.server 8000`; no checkout do Site, use `python -m http.server 8000 --directory dist`. Abra localhost:8000. O simulador funciona localmente, sem dependências de rede.

## Motor
- Física de passo fixo a 60 Hz em engine.js; Canvas 2D em app.js.
- Cada esfera tem fios presos à circunferência, corte por toque inimigo e três novos fios a cada reflexão na parede. Eliminação ocorre somente quando os fios chegam a zero.
- Uma seed e sua configuração determinam todos os movimentos. O código copiado contém ambos.
- Busca até 450 candidatos, aceita somente os que terminam com um vencedor entre 30 e 90 s (incluindo 1 s inicial e 2,5 s finais).
- Exportação quadro a quadro via WebCodecs quando disponível, em 9:16, 720p/1080p, 30/60 fps fixos. O modo Automático prioriza H.264/AAC em MP4 e depois VP9/Opus em WebM. A opção MP4 prioriza o formato, mesmo que precise usar MediaRecorder em tempo real; o FPS efetivo dessa alternativa depende da máquina. Mantenha a aba aberta. Áudio opcional com efeitos originais de corte sincronizados ao motor. Cada fio destruído contribui um transiente; cortes simultâneos são normalizados para evitar saturação. Volume ajustável. O MP4 com áudio depende do suporte do navegador; WebM/Opus como alternativa.
- Biblioteca de seeds local ao navegador.

## Visual do vídeo
- Sem texto (padrão): arena e marca d’água fixa @oddly.seeded no centro.
- English: título, placar e resultado em inglês; mesma marca d’água.
- Interface do Studio em português.

## Testes
Execute `node tests/engine-audio.test.cjs` para verificar a simulação determinística e a síntese dos efeitos de corte.

Versão anterior do GitHub preservada em `legacy/index.html`.
