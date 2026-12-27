# Kinetica Studio
Estúdio web buildless para vídeos verticais de simulações determinísticas.

## Executar localmente
Sirva o diretório que contém `index.html` com um servidor HTTP estático: no repositório GitHub, use `python -m http.server 8000`; no checkout do Site, use `python -m http.server 8000 --directory dist`. Abra localhost:8000. O simulador funciona localmente, sem dependências de rede.

## Motor
- Física de passo fixo a 60 Hz em engine.js; Canvas 2D em app.js.
- Cada esfera tem fios presos à circunferência, corte por toque inimigo e três novos fios a cada reflexão na parede. Eliminação ocorre somente quando os fios chegam a zero.
- Uma seed e sua configuração determinam todos os movimentos. O código copiado contém ambos.
- Busca até 450 candidatos, aceita somente os que terminam com um vencedor entre 30 e 90 s (incluindo 1 s inicial e 2,5 s finais).
- Exportação quadro a quadro via WebCodecs quando disponível, em 9:16, 720p/1080p, 30/60 fps fixos. O modo Automático prioriza H.264/AAC em MP4 e depois VP9/Opus em WebM. A opção MP4 prioriza o formato, mesmo que precise usar MediaRecorder em tempo real; o FPS efetivo dessa alternativa depende da máquina. Mantenha a aba aberta. Áudio opcional com efeitos originais sincronizados a cada corte, batida na parede e eliminação. Cada categoria possui cinco timbres, modo aleatório, volume próprio e opção Desativado. Volume geral ajustável. Cortes simultâneos são normalizados para evitar saturação. O MP4 com áudio depende do suporte do navegador; WebM/Opus como alternativa.
- Biblioteca de seeds local ao navegador.

## Visual do vídeo
- Sem texto (padrão): arena, marca d’água fixa @oddly.seeded no centro e placar de esferas/fios restantes sem palavras.
- English: título e resultado em inglês, com o mesmo placar e marca d’água. Nenhum dos modos exibe cronômetro, tempo restante ou progresso.
- Borda e interior da arena personalizáveis por seletor de cor. Configurações de visual e som são salvas no navegador.
- Interface do Studio em português.

## Testes
Execute `node tests/engine-audio.test.cjs` para verificar a simulação determinística e a síntese dos efeitos de corte.

Versão anterior do GitHub preservada em `legacy/index.html`.

## Kinetic Music
No painel Áudio da batalha, alterne entre ASMR e Kinetic Music. O segundo modo gera música original localmente com cinco estilos (lo-fi, techno, ambient, chiptune, percussivo), BPM ajustável, sincronização exata ou aproximação de até 55 ms ao pulso (cortes simultâneos formam pequenos rolls), batida de acompanhamento opcional e seed musical independente. Cada corte aciona uma nota/ataque; os impactos acionam a percussão, as eliminações disparam uma resolução curta, e a atividade sonora diminui com a batalha. A física não é alterada. Volume 0 silencia a categoria. Importe seus próprios samples de até 25 MB e use os primeiros 2 segundos, decodificados e normalizados localmente; os arquivos não são enviados nem persistidos após recarregar. Os demais ajustes são salvos localmente. Prévia e exportação usam a mesma função de síntese. Não há músicas comerciais embutidas nem necessidade de API.
Teste adicional: `node tests/music.test.cjs`.

### Exportação e compatibilidade
A versão atual testa os codificadores com oito quadros antes de iniciar, limita filas e esperas de finalização e não exibe 100% até gerar o arquivo. No modo compatível, o gravador solicita os dados finais, encerra as trilhas caso a finalização demore e encerra com erro explícito se o navegador não produzir um arquivo utilizável (sem espera infinita). No iPhone/iPad, MP4 é priorizado quando disponível e a tela de vídeo pronto oferece download iniciado por toque e compartilhamento quando suportado. Se o codificador principal falhar durante a renderização, a interface indica explicitamente a segunda tentativa. Recomenda-se começar em 720p/30 fps no celular; 1080p/60 fps depende do aparelho. Teste de regressão: `node tests/export.test.cjs`.

### Verificação de áudio
Quando o áudio está habilitado, o exportador confere se o arquivo contém amostras de áudio. No MP4, também confere a duração e, quando o navegador permite decodificar a faixa, se ela não está silenciosa. Se o gravador omitir o áudio, tenta codificar a trilha original em AAC via WebCodecs ou usar a gravação AAC de reserva e combina as faixas sem recodificar o vídeo. Se ambos falharem, apresenta um erro explícito e oferece vídeo e WAV separados, não um MP4 silencioso anunciado como sucesso. O estado desativado continua permitindo vídeos sem áudio. `node tests/mp4-audio.test.cjs` testa MP4 plano e fragmentado e verifica a existência de áudio no WebM (FFmpeg opcional).

MP4 prioriza H.264/AAC; se o gravador fornecer outro codec de áudio, tenta converter para AAC antes da entrega. No iPhone/iPad, não anuncia sucesso com áudio MP4 não-AAC; em outros aparelhos, informa quando a alternativa com áudio verificado pode ter compatibilidade limitada.
