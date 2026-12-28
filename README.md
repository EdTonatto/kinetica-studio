# Kinetica Studio
Estúdio web estático para simulações procedurais determinísticas e vídeos verticais. Abra [GitHub Pages](https://edtonatto.github.io/kinetica-studio/) ou rode `python -m http.server 8000` na raiz e abra localhost:8000. Sem servidor de processamento, API ou upload obrigatório.

## Capas TikTok
- Abra **Capa** na prévia ou **Gerar capa TikTok** em Exportação. A capa usa a arena da seed ativa e o tema atual, sem os textos/placar do vídeo; é possível escolher o frame, editar título e episódio, ajustar desfoque e degradê radial (65% por padrão) e ocultar a marca.
- PNG e JPEG 1080 × 1920 são gerados localmente. O próximo número é salvo por motor no navegador após gerar o arquivo; baixar outro formato na mesma sessão preserva o número da capa. Números podem ser editados manualmente.

## Real Music
- Importe um arquivo local de música autorizado (até 50 MB / 10 minutos, formatos reconhecidos pelo navegador). Selecione o trecho inicial, repetição opcional, volume musical e volume ASMR.
- Contínuo, Trigger (revela a faixa nos eventos), Advance (avança apenas em janelas de eventos), filtro dinâmico e desbloqueio progressivo. O final da rodada libera a música; os mesmos eventos e PCM são usados na prévia e na exportação. Os arquivos permanecem na sessão, sem envio para servidor; a saída usa a trilha mono existente.
- A seleção de eventos suporta colisões, cortes/conquistas/escapadas e eliminações. Não baixa música de serviços externos.

## Mega Ring
- Um competidor, de 100 a 10.000 anéis em grupos com aberturas rotativas alinhadas, velocidades e direções derivadas da seed. A esfera segue uma trajetória cartesiana em linha reta e reflete a velocidade na normal da parede em cada impacto; pode cruzar o centro e quicar na parede oposta. O motor verifica continuamente as paredes em cada tick e remove somente as que foram cruzadas pela abertura. A velocidade acompanha a escala dos anéis e a câmera segue a fronteira das barreiras restantes, sem zoom pulsante a cada quicada. Seeds antigas do Mega Ring podem ter resultados diferentes após esta revisão.
- Câmera dinâmica, contador central, timer opcional, rastro e partículas, quatro paletas de anéis. A renderização usa nível de detalhe (até 190 arcos por quadro), sem simular todos os anéis a cada tick. A arena não tem preenchimento ou recorte circular: os anéis estendem-se até as bordas do vídeo vertical, usando o fundo do tema geral.
- O Real Music em modo Automático reage às escapadas, e o filtro abre durante as sequências de anéis destruídos. O final libera o áudio sem o visualizador musical, reservado para uma etapa posterior. Seed portátil inclui quantidade, paleta e timer; o gerador de capas usa o motor real.

## Arquitetura
- `engine.js`: Thread Arena original preservada, física a 60 Hz, fios cortados ao contato, +3 fios ao bater na parede e eliminação com zero fios.
- `modes/common.js`: relógio, PRNG por seed, estado-base e eventos de cada simulação.
- `modes/{territory,ring,race,poly,tiles,mega}.js`: motores independentes, com contrato de criação, passo, placar e metadados.
- `simulations.js`: registro e adaptador comum para criação, passo, avaliação, clone e busca temporal.
- `simulation-render.js`: desenho específico dos novos modos. `app.js`: composição visual, controles, reprodução, biblioteca e orquestração de exportação compartilhados.
- `audio.js`: timeline derivada da física e síntese de efeitos ASMR; `music.js`: música generativa original baseada nos mesmos eventos.
- `video-export.js`, `mp4-audio.js`, `diagnostics.js`: codificação, mux, recuperação e verificações.

| Simulação | Mecânica | Placar |
|---|---|---|
| Thread Arena | Cortar os fios rivais e criar três fios ao bater na borda | Fios restantes |
| Territory Wars | Arena quadrada, colisões entre esferas e conquista de células; a cor mais fraca perde território gradualmente até sobrar uma | Percentual do território |
| Ring Escape | Anéis espaçados; colisões elásticas entre esferas e paredes, aberturas, remoção progressiva e câmera dinâmica | Anéis atravessados |
| Marble Race | Pista vertical com gravidade, pinos, rampas, barras giratórias e colisões; primeira esfera na chegada vence | Percentual do percurso |
| Falling Tiles | Plataforma hexagonal: contato inicia rachadura, pressão acelera desgaste, buracos causam quedas; última esfera vence | Hexágonos rompidos por cor |
| Polyrhythm (oculto no Studio) | Órbitas com períodos distintos e pulsos em quatro pontos | Pulsos por esfera; sem vencedor |

A busca testa até 450 candidatos, retorna até cinco seeds efetivamente concluídas e com duração de 30 a 90 s (incluindo 1 s de introdução e 2,5 s finais). Seeds copiadas incluem configurações e, nos novos modos, um sexto campo com o identificador do motor. Seeds antigas de cinco campos continuam executando Thread Arena; a biblioteca existente é preservada. Polyrhythm não é competição. O motor nunca muda a física para forçar um vencedor ou uma música.

## Visual e áudio
Arena personalizável, marca d’água fixa @oddly.seeded, placar de esferas e números mesmo sem texto; English opcional. Nenhum cronômetro no vídeo. ASMR independente por categoria (cortes/conquistas/pulsos, impactos/acentos, eliminações/vitória); cinco timbres, volume, aleatório e desativação. Kinetic Music: cinco estilos originais, BPM, sincronização exata ou ajuste ao pulso de até 55 ms, acompanhamento, seed musical independente e importação local de samples de até 25 MB (primeiros 2 s; não persistem após recarregar). Prévia e exportação usam a mesma síntese.

## Exportação
9:16, 720×1280 ou 1080×1920, 30/60 FPS. O modo explícito MP4 H.264/AAC exige os codecs de fato no arquivo, com trilha decodificada não silenciosa quando áudio habilitado e diferença de duração máxima de 350 ms. Automático permite WebM VP9/Opus e outros MP4 compatíveis com o navegador; WebM é alternativa explícita. WebCodecs tenta quadro a quadro com teste real dos codificadores, depois MediaRecorder em tempo real, com limites de espera e uma única segunda tentativa. 100% apenas após entrega; em iOS, download iniciado por toque e compartilhamento quando disponível.
Se MP4 perder áudio, tenta AAC via WebCodecs e gravação AAC de reserva, remux sem reencodar vídeo. Se não passar, fornece o vídeo original e WAV sincronizado quando possível. Nunca rotula codec alternativo como H.264/AAC. WebM verifica amostras de áudio e, quando Web Audio consegue decodificar, verifica o sinal; se não decodificável, informa apenas presença de faixa. Mantenha a aba visível. 720p/30 recomendado em celulares.

### Diagnóstico por dispositivo
Clique **Diagnóstico de exportação**: gera um clipe de 2 s com pulsos reais, testa WebCodecs e MediaRecorder, lê as faixas MP4, verifica H.264/AAC, duração e decodifica o áudio, informando pico e diferença A/V. O teste é executado no navegador real que você estiver usando. Um resultado negativo não implica que todos os navegadores daquele sistema falhem. Ele não garante desempenho em 1080p/60.
Em seguida, faça exportação de uma seed completa, confirme que toca no player nativo e que o áudio acompanha eventos visuais. Teste Safari no iPhone/iPad, Chrome no Android, Chrome/Edge no Windows e Safari/Chrome no macOS. Playwright iPhone/Pixel não equivale a um dispositivo físico.

## Testes
```sh
for f in tests/*.test.cjs; do node "$f" || exit 1; done
```
FFmpeg/ffprobe necessários para media-integration; mp4-audio também verifica entradas fragmentadas e planas. Testes incluem regressão de Thread Arena, 20 seeds por motor, determinismo, invariantes, síntese ASMR/Kinetic Music, timeouts, recuperação, duração, decodificação e janelas de eventos.

O workflow Kinetica checks roda testes unitários/ mídia em Linux e testes de navegador em VMs Windows, macOS e Linux, além de perfis móveis emulados. Não são dispositivos físicos.

Teste de navegador automatizado independente:
```sh
npm install --no-save playwright
npx playwright install chromium webkit
node tests/browser.cjs
```
Variáveis opcionais: KINETICA_TEST_MODE=race (padrão mega no Linux desktop, tiles nos demais), KINETICA_BROWSER_BINARY (executável Chromium local), KINETICA_CHANNEL=chrome (Chrome instalado), KINETICA_PROFILE=ios-emulated ou android-emulated. Testa os modos, diagnóstico real, exportação completa, codecs, resolução, decodificação, duração e janelas de áudio. Registra fallback se não houver H.264/AAC; não declara compatibilidade nativa nesse caso.

### Histórico de validação da versão modular (antes da revisão de física)
- Thread Arena original: seed K-152 manteve 69,2667 s e 661 cortes. Novos modos: 20/20 seeds válidas em cada modo no conjunto K-0…K-19 (configuração padrão); Thread: 6/20 válidas por seleção natural.
- Chrome de nuvem Linux: todos os cinco modos abriram; Ring Escape K-0 exportou 720×1280/30, duração 38,983 s, VP9/Opus, pico -9,4 dBFS, 28/28 janelas de cortes sonoros e decodificação sem erros. H.264/AAC nativo não confirmado pelo diagnóstico.
- FFmpeg + mux MP4 do aplicativo: Ring Escape K-0, áudio real da simulação, vídeo de teste H.264 360×640; AAC decodificado, pico -5,6 dBFS, diferença de duração 38 ms, 28/28 janelas sonoras. Não é teste de encoder nativo de navegador.
- iOS, Android, Windows e macOS físicos não estavam disponíveis para validação. Não se declara teste nativo nessas plataformas; o diagnóstico e o script permitem testar onde houver acesso.

### Revisão da física
- Territory Wars: todas as células começam com dono; colisões elásticas de esferas e paredes quadradas; desempate determinístico. O calendário de eliminações é determinístico por seed: primeira entre 20 e 39 s do vídeo, intervalos de pelo menos 7 s e duelo final de pelo menos 15 s. Uma contagem regressiva de 5 s aparece antes de cada eliminação (não indica o tempo total do vídeo). A cor com menos território perde suas células aos poucos nos últimos 2,4 s; cada cor mantém ao menos uma célula até a rodada que a elimina. A última cor ocupa toda a arena.
- Ring Escape: trajetórias cartesianas com colisões elásticas entre esferas e nas paredes curvas e extremidades das aberturas, oito subpassos por quadro, anéis mais espaçados e passagem quando a esfera atravessa a abertura inteira. Um anel desaparece gradualmente apenas após todas as esferas saírem; antes disso é possível retornar por sua abertura. A câmera abre progressivamente para manter todas visíveis. O código e configuração das seeds existentes são preservados, mas a nova física altera os resultados e algumas seeds antigas podem não cumprir a duração escolhida.
- `tests/arena-physics.test.cjs` cobre 36 partidas por modo, colisões, limites, propriedade das células, eliminação, e distância a arcos sólidos. Seeds dos dois modos podem produzir resultados diferentes das versões anteriores; Thread Arena e Polyrhythm permanecem intactos nesta revisão.

### Marble Race e temas
- Marble Race usa coordenadas de mundo, física de gravidade a 60 Hz com três subpassos, colisões cápsula/esfera e esfera/esfera, obstáculos gerados por seed (densidades de pinos, espaçamento vertical, deslocamentos laterais, rampas e barras de tamanhos e inclinações variados), e câmera que segue a esfera líder. O áudio dos impactos usa a categoria de impacto existente, com supressão de contatos repetitivos de repouso; a primeira chegada determina o vencedor.
- Polyrhythm permanece registrado no motor e nos testes, mas não aparece no seletor nem na biblioteca visível; seeds antigas continuam armazenadas e são temporariamente bloqueadas na interface.
- Original (gradiente anterior preservado), Ultravioleta, Pôr do sol e Polar. Fundo externo, borda e interior são independentes; qualquer ajuste vira Personalizado. Temas persistem localmente e são aplicados à prévia e a todos os quadros exportados.
- `tests/race-theme.test.cjs` valida 20 seeds, colisões e duração, som, presets e retenção do motor Polyrhythm.

Versão anterior preservada em `legacy/index.html`.



### Falling Tiles
- Formato da arena: Circular (padrão, compatível com seeds antigas) ou Hexagonal, com seis paredes físicas e piso recortado pelo contorno. A seed portátil inclui o formato hexagonal.
- Hexágonos em coordenadas axiais, desgaste progressivo iniciado exclusivamente por contato; repetição de contato acelera a quebra. A esfera perde suporte por 0,18 s antes da queda. Colisões entre esferas e borda, sem eliminações por timer ou vencedor forçado; empate ou duração fora da faixa são rejeitados na busca.
- Contato e ruptura geram eventos de corte/rachadura, colisões usam impacto, quedas e vitória usam eliminação; ASMR e Kinetic Music existentes compartilham a timeline. Cores, marca-d’água e exportação usam a composição comum.


## Core Break

Selecione **Core Break** em Simulação. O painel abre uma busca local, com até 50 tentativas por padrão e classificação das primeiras cinco partidas completas. Use o menu de etapas para editar o projeto e **Gerar partida** para aplicar alterações. A prévia grande exibe a última partida carregada. A miniatura mostra o desenho em edição.

- **Arena** aceita contornos prontos, textos e máscaras PNG/SVG por transparência. Para aproveitar as cores da imagem, escolha Imagem em Blocos. Fontes dependem do navegador. O JSON guarda a máscara rasterizada e as seeds. Partes separadas de um caractere podem receber pontes verticais. Entradas são abertas pela base de cada componente visível a partir de baixo.
- **Estruturas** permite paredes ou ramos independentes. Em Editar desenho, arraste para desenhar e use Shift para traços retos. Para modificar itens procedurais, use Editar gerados. Mover e Ponto selecionam o vértice mais próximo da camada escolhida. Entrada usa a posição horizontal. Contorno substitui a máscara. O botão Buscar estrutura acessível testa novas seeds de estruturas livres e mantém os traços manuais.
- A grade resolve a geometria em até 210 células por lado. Cada célula tem largura 1 e a bola tem raio 0,32. O validador testa corredores livres e conectividade por faces após remoção progressiva dos blocos. Acessibilidade geométrica não garante uma partida vencedora. Estruturas vermelhas exigem revisão. As paredes só mudam no editor.
- **Power-ups** têm probabilidades individuais por bloco. Captura utiliza a plataforma, Colisão exige contato de uma bola e Instantâneo aplica o efeito na quebra. O limite de bolas também vale para os multiplicadores. Colisões entre bolas são opcionais e discretas. Contra blocos e paredes o motor calcula o primeiro impacto ao longo do deslocamento.
- **AutoPlay** inclui introdução de 1 s e final de 2,5 s na faixa de 30 a 100 s. Para tempo exato, iguale mínimo e máximo. Natural aceita somente a duração original. Adaptive admite ajuste uniforme de tempo até fator 1,35 e Cinematic até 2. Com relançamento ativo, os dois últimos podem sacar uma nova bola após quatro segundos físicos de estagnação. A velocidade de reprodução nunca remove blocos. O worker rejeita partidas incompletas após 9.000 passos e reavalia o replay vencedor. Na ausência de resultados, mude as seeds, o intervalo ou a geometria.
- **Visual e áudio** usa a infraestrutura global. Exporte no painel do Studio. A disponibilidade de codecs depende do navegador. Para reproduzir uma partida específica salve a seed completa na biblioteca. O preset JSON salva a configuração de edição.

Teste específico com `node tests/core.test.cjs`. Para a suíte completa, execute os arquivos `tests/*.test.cjs` individualmente e `node tests/browser.cjs` com Playwright instalado.

### Entry Challenge

Em Arena, ative **Entry Challenge**. Escolha entrada estreita, longa, curva, em zigue-zague ou deslocada, largura em diâmetros de bola (arredondada para células da grade) e obstáculos opcionais. O anel móvel contorna a boca do corredor, com uma abertura que gira. Portões e barreiras usam células físicas indestrutíveis, atualizadas por passo, e aguardam quando o próximo movimento ocuparia a posição de uma bola. A seed de entrada controla os traçados e o comportamento inicial.

Em AutoPlay, configure a dificuldade, a assistência progressiva e a janela da primeira entrada no vídeo (incluindo a introdução). O padrão, ao ativar, é curva, 25%, largura 2,5 diâmetros e entrada entre 4 e 10 s. O planejador requer destruição completa e passagem real pela abertura dentro dos dois intervalos, inclusive após eventuais ajustes de reprodução. Quando não encontra uma partida, informa que é necessário ajustar os parâmetros. A opção vem desligada para preservar as arenas e seeds anteriores.

### Territory Wars — Frontier Bounce

No seletor **Territory Wars → Variante**, escolha Frontier Bounce (novo padrão)
ou Classic (mantém as eliminações por rodada e as seeds anteriores).
No Frontier, a esfera rebate na malha adversária e converte uma área ligada ao
contato; o raio (1–5), o formato, a elasticidade e a proteção de conectividade
são configuráveis. Uma esfera que perde espaço e não pode ser deslocada para
uma posição legal próxima é eliminada. A última esfera viva vence; células
remanescentes de cores eliminadas continuam no mapa, podendo ser conquistadas
por impacto durante a batalha. Não há colapso programado nesse modo.

A pré-simulação testa até 13 velocidades globais com intensidade adaptativa
ativada. O Sudden Death acelera a física e aumenta a área dos impactos, sem
escolher uma cor ou forçar uma eliminação. Somente partidas completas dentro
da faixa (incluindo abertura e encerramento) são aceitas. A busca pode falhar:
nesse caso, ajuste os parâmetros, varie a seed ou amplie a duração. Seeds
portáteis `TW:` armazenam a configuração e a velocidade calibrada para replay,
prévia, áudio e exportação determinísticos. A faixa inicial é de 60–90 s e
pode ser ajustada pelos controles globais (30–90 s).

### Formato de arena compartilhado

Em **Composição → Formato da arena**, escolha circular, quadrada, retangular, triangular, pentagonal, hexagonal, octogonal, losango, estrela, cruz, irregular, vertical (9:16), procedural ou aleatório. A prévia do contorno e a rotação estática ficam acima dos demais parâmetros do motor. Ao mudar de modalidade, o seletor volta ao formato original daquele motor; ao carregar uma seed salva, o formato e a rotação são restaurados.

- Thread Arena: colisão e âncoras dos fios seguem o contorno.
- Territory Wars (Classic e Frontier): a malha é recortada e as células externas não podem ser conquistadas; a pontuação considera apenas células jogáveis.
- Falling Tiles: a plataforma é recortada pelo contorno físico.
- Ring Escape: os anéis concêntricos têm o formato escolhido, com aberturas móveis e reflexão nas seções sólidas. A borda circular de enquadramento não é uma barreira física.
- Mega Ring: a geometria é aplicada aos anéis, sem parede externa; os anéis continuam crescendo e a câmera acompanha a simulação.
- Marble Race: o contorno é alongado pela pista vertical, com largura mínima de passagem e linha de chegada aberta.
- Core Break: o editor de formas do núcleo continua sendo a fonte de verdade e inclui os presets adicionais, além de textos, imagens e desenho livre. A área de lançamento e o paddle não são recortados.

Os presets procedural e aleatório usam a seed (no Core Break, a seed independente da arena). O motor Polyrhythm, atualmente oculto no seletor de modalidades, também usa as geometrias nas suas órbitas.

O formato e a rotação são parte da configuração validada, não apenas do desenho: pré-simulação, timeline, capa e exportação compartilham o mesmo estado. Seeds com formatos novos usam o prefixo `AG:` (Frontier mantém `TW:`, Core Break mantém `CB:`); as seeds antigas e os formatos padrão continuam funcionando. A busca só aceita partidas concluídas dentro da duração escolhida e pode não encontrar uma seed para combinações extremas. O contorno vertical mantém a proporção 9:16, sem modificar a resolução do vídeo.

Teste: `node tests/global-arena.test.cjs`.

## Automação MCP (opcional)

O modo manual do navegador continua completamente independente. Em **Automação**, conecte o serviço pessoal Cloudflare Workers Free + D1 Free para enfileirar geração, executar buscas de seeds e consultar metadados. A execução e os vídeos ficam no worker local; nenhum armazenamento de mídia na nuvem. Consulte [instalação, autenticação, deploy, testes e limitações](docs/MCP-DEPLOY.md).
