# Kinetica Studio — MCP e worker local

## Arquitetura e auditoria

Base auditada: commit `b8721fcde215ba4807453aab3b3cd5ab28f4b5a5`. O site original é estático. A API `simulations.js` registra oito motores (Thread Arena, Territory Classic/Frontier, Ring Escape, Marble Race, Falling Tiles, Mega Ring, Core Break e Polyrhythm oculto). `app.js` compõe canvas, timeline, temas e áudio; `core/worker.js` faz planejamento Core; `video-export.js` implementa exportação manual via codecs do navegador. O worker reaproveita a mesma composição e timeline em Chromium local, não uma reimplementação da física.

- GitHub Pages continua estático e sem dependência de serviços. O único acréscimo ao editor principal é o link Automação; `core/editor.js` expõe uma função pura de rasterização tipográfica para o worker. A geração manual, Real Music, música do usuário, capas, biblioteca de seeds e exportação originais permanecem independentes.
- Cloudflare Workers **Free**: HTTP JSON-RPC MCP stateless, OAuth Authorization Code/PKCE, API administrativa separada da API do worker. D1 **Free** guarda especificações, fila, progresso, seleção, catálogos e metadados de vídeo, **nunca arquivos de vídeo, áudio ou thumbnails**.
- PC: Node.js 22+, Chromium Playwright local, FFmpeg/ffprobe, biblioteca em disco. Comunicação de saída HTTPS; não precisa abrir porta no roteador. O worker faz polling a cada 15 s em idle, heartbeat por minuto, lease de 3 min e renovações a cada 15 s enquanto renderiza. Um render por processo.
- O render automatizado escolhe até cinco resultados válidos, ranqueia por proximidade da duração alvo ou, no Core, utiliza o planejador original, incluindo Entry Challenge. As partidas são reais: não são simuladas por animações falsas. Configuração normalizada e seed selecionada ficam nos metadados; o replay portátil exato é guardado **apenas no disco local**.
- O worker usa o renderer Canvas original e o ASMR original, e gera quadros JPEG de alta qualidade sequencialmente para FFmpeg (H.264/AAC ou VP9/Opus). Não depende de WebCodecs no Chrome headless. A saída é validada por ffprobe antes de ser publicada. O modo manual conserva seu pipeline de codecs original. Cores e geometria são compartilhadas.
- O armazenamento remoto de mídia é proibido: sem R2, Render, PostgreSQL, Cloudflare Queues, serviços de vídeo e sem serviços pagos. O Tunnel opcional apenas encaminha acesso ao PC, sem cache de vídeos.

## 1. Cloudflare — intervenção do proprietário

O banco D1 `kinetica-mcp` e o subdomínio `edtonatto.workers.dev` já foram provisionados pelo proprietário. O arquivo `automation/cloud/wrangler.toml` está vinculado ao Database ID informado; o identificador de recurso integra a configuração, mas não concede acesso ao banco. O endereço de produção será **https://kinetica-mcp.edtonatto.workers.dev**. Não crie outro banco, não altere o outro Worker da sua conta e confirme que o plano continua **Workers Free**.

Não coloque segredos na conversa ou em commits. Use a tela de secrets do Cloudflare, um gerenciador de senhas ou GitHub Actions Secrets exclusivamente para credenciais de deploy.

### Opção A — publicar em um terminal (mais simples; não precisa de token de API no GitHub)

No repositório atualizado, com Node.js instalado:

```sh
cd automation/cloud
npx --yes wrangler@4 login
npx --yes wrangler@4 d1 migrations apply DB --remote
npx --yes wrangler@4 deploy
npx --yes wrangler@4 secret put ADMIN_TOKEN
npx --yes wrangler@4 secret put WORKER_TOKEN
npx --yes wrangler@4 secret put OWNER_CODE
```

O login abre o Cloudflare para autorização pessoal. Se pedir escolher conta, use a conta do subdomínio `edtonatto.workers.dev`. As migrações são versionadas e executadas no banco já criado, não em outro banco. Não repita a etapa de gerar segredos se quiser preservar os existentes.

### Opção B — deploy manual pelo GitHub Actions

Foi incluído o workflow [Kinetica MCP deploy (Cloudflare Free)](https://github.com/EdTonatto/kinetica-studio/actions/workflows/kinetica-mcp-deploy.yml). Ele só roda por acionamento manual na main, usa o banco existente, valida o bundle antes de publicar e não cria recursos de armazenamento. Para habilitar, crie um API token Cloudflare com permissões de editar Workers Scripts e D1, restrito à sua conta (no painel atual, use as permissões equivalentes a Editor de Workers e D1). Em Settings > Secrets and variables > Actions do repositório, guarde `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` como repository secrets. Nunca informe o token por chat ou no commit. Em Actions, abra o workflow e use Run workflow na main. Configure os três runtime secrets no Cloudflare, em Worker > Settings > Variables and Secrets, tipo Secret. O deploy não depende deste workflow se optar pelo terminal.

### Opção C — integração Git do próprio Cloudflare (opcional)

Crie o Worker via Workers & Pages > Create application > GitHub, selecione o repositório `edtonatto/kinetica-studio` e branch `main`. Nome: `kinetica-mcp`; diretório raiz: `automation/cloud`. Deploy command: `npx --yes wrangler@4 d1 migrations apply DB --remote && npx --yes wrangler@4 deploy`. O token de build deve ter acesso ao Workers Scripts e D1. Não conecte o GitHub Pages ao Cloudflare nem use Pages/Assets na configuração desse Worker. Desative preview builds e configure os runtime secrets após o primeiro deploy. Se o Cloudflare solicitar upgrade, cancele e use a opção A.

O callback OAuth padrão é o estável do ChatGPT; se ChatGPT mostrar outro callback no painel, substitua OAUTH_REDIRECT pelo URL HTTPS **exato** do ChatGPT antes de religar. Use somente callback da plataforma.

Cada segredo independentemente aleatório, de pelo menos 32 caracteres. Gere cada um no seu PC:
```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```
ADMIN_TOKEN: para dashboard e teste administrativo; WORKER_TOKEN: só para endpoints do worker; OWNER_CODE: autorização humana no fluxo OAuth. Guarde-os em gerenciador de senhas. Nenhum token deve ser colocado em URL. Não reutilize tokens entre papéis. Verifique `https://kinetica-mcp.edtonatto.workers.dev/health`; deve mostrar `ok:true` após configurar segredos.

Cloudflare Free atualmente limita Workers a 100 mil requisições/dia e D1 a 5 milhões de linhas lidas/100 mil escritas por dia, 500 MB por banco e 5 GB por conta. Um PC em polling inativo de 15 s usa cerca de 5.760 claims/dia + 1.440 heartbeats/dia, além das requisições de trabalho. Consulte o painel de uso; não faça upgrade quando atingir limite. O worker retenta em falhas, e o modo manual continua funcionando.

Fontes oficiais: [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

## 2. Instalar worker no PC (Windows 11)

Clone/baixe o repositório completo. Instale gratuitamente Node.js LTS (22 ou superior) e FFmpeg com ffprobe no PATH. Pode usar:
```powershell
winget install --id OpenJS.NodeJS.LTS --exact
winget install --id Gyan.FFmpeg --exact
```
Após abrir novo terminal, execute `automation\local\install.cmd` (duplo clique), ou:
```powershell
powershell -ExecutionPolicy Bypass -File automation/local/install.ps1
```
O instalador baixa Chromium, prepara config.json, pergunta o WORKER_TOKEN de forma mascarada e cria um atalho na área de trabalho. Selecione pasta local, por exemplo `C:\Users\SeuUsuario\Videos\Kinetica`. Nunca use pasta sincronizada com nuvem se quiser garantir armazenamento exclusivamente local. Proteja config.json com permissões do seu usuário. A execução é no usuário, não como administrador. Linux/macOS: `bash automation/local/install.sh`, edite config.json, depois `cd automation/local && npm start`.

Abra Kinetica Worker pelo atalho ou `npm start` na pasta automation/local. Mantenha o PC ligado. O dashboard local exige libraryToken (gerado no instalador). Em `http://127.0.0.1:8765`, informe esse token e importe manualmente MP4/WebM, ou veja os arquivos automatizados. Seed completa pode ser copiada dos vídeos automatizados para o editor manual. Se quiser abrir um arquivo manual em outro computador, use a biblioteca local ou o Tunnel opcional. Nenhum arquivo é enviado ao Workers.

Para interromper use Ctrl+C; a fila fica no D1. Reiniciar o mesmo workerId recupera tarefas após lease expirar; resultados em disco já salvos são reutilizados e sincronizados. Após três leases expirados, tarefa falha e exige Retry. Não use o mesmo workerId em dois PCs; as tarefas expiradas retornam ao PC dono para evitar arquivos duplicados. Se o PC não voltar, cancele e reexecute em outro worker. Um lock de pasta impede instâncias duplicadas; PID morto é recuperado ao reiniciar. Se PID tiver sido reutilizado, confirme que o worker parou antes de remover .worker.lock. Não há exclusão remota de arquivo.

## 3. GitHub Pages e painel

O Pages deve continuar usando main / raiz (GitHub Settings > Pages). A página de automação é `https://edtonatto.github.io/kinetica-studio/automation.html`. Informe URL Worker e ADMIN_TOKEN; token permanece em memória enquanto a aba está aberta. Crie lotes de até 20 objetos JSON. O painel exibe status, fase, percentual, workers online/offline, cancelar/reexecutar e metadados. Não depende da biblioteca local para consultar metadados.

Exemplo de geração:
```json
[
  {"engine":"territory","min":60,"max":90,"attempts":30,"config":{"frontier":true,"arenaShape":"hexagonal"},"theme":{"background":"#08111b","border":"#ff6b6b","fill":"#101827"},"resolution":1080,"fps":60,"format":"mp4","audio":"asmr","title":"Territory Wars","tags":["OddlySeeded"]},
  {"engine":"ring","seed":"K-0","min":30,"max":90,"resolution":720,"fps":30,"format":"mp4","audio":"asmr"}
]
```
Um objeto pode usar `"action":"select"` para pesquisar seeds sem produzir vídeo. Sem seed, a busca é determinística em função do ID da tarefa. A mesma chave de idempotência não pode ser usada para conteúdo diferente; uma nova chave gera nova tarefa. Tarefa que não encontra partida na faixa falha com motivo, sem fabricar vencedor. Duração inclui abertura e final.

## 4. Conectar ChatGPT

URL remota: `https://kinetica-mcp.edtonatto.workers.dev/mcp`. Em Configurações > Apps > Criar, ou na seção Plugins > adicionar servidor MCP customizado (o caminho depende da interface/conta), configure OAuth, URL, e DCR quando solicitado. Se exigir cliente pré-registrado, client ID `kinetica-chatgpt`, método de autenticação no token endpoint `none` (PKCE), endpoints `/authorize`, `/token`, `/register`. Descoberta RFC 9728/RFC 8414 está publicada. Durante a autorização digite OWNER_CODE **somente na página HTTPS do seu Worker**. Autorize e confirme as ferramentas. Se callback não corresponder ao OAUTH_REDIRECT, ajuste a configuração, redeploy e tente novamente.

Ferramentas: list_engines, get_engine_schema, select_seeds, generate_video, generate_batch, list_jobs, get_job, cancel_job, retry_job, regenerate_video, list_library, worker_status. Use IDs e chaves idempotentes; respostas são metadados, não vídeo. Exemplo: "Pesquise 5 seeds de Ring Escape hexagonal, 30–45 s, cores X/Y; depois enfileire a melhor para MP4 1080×1920 60fps". O ChatGPT pode chamar select_seeds, acompanhar get_job e enviar generate_video com seed/config escolhidos. Não é preciso o PC estar online para enfileirar.

Teste com curl (substitua variáveis em ambiente local; nunca publique segredos):
```sh
curl -X POST "$WORKER_URL/mcp" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```
Sem token deve responder 401 com WWW-Authenticate; um WORKER_TOKEN não pode acessar MCP. OAuth codes são únicos, PKCE S256; access token expira em 1h e refresh em 30 dias com rotação. A revogação no endpoint /revoke invalida o token informado; para revogar todos os acessos OAuth, esvazie oauth_tokens e oauth_codes via D1 console e troque OWNER_CODE. Reautorize o ChatGPT se necessário. Esta é uma instalação pessoal de um único proprietário, não uma plataforma de múltiplos clientes. Confirme a disponibilidade de MCP customizado no seu plano/workspace, sem contratar serviços.

Referências: [Conectar MCP no ChatGPT](https://help.openai.com/pt-br/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [OAuth para MCP](https://developers.openai.com/plugins/build/auth).

## 5. Tunnel opcional, somente com autenticação

Não é necessário ao MCP nem à geração. Para acessar os vídeos remotamente, use Cloudflare Tunnel + Cloudflare Zero Trust Access gratuito **se já possuir domínio compatível**. Não compre domínio. Sem domínio, mantenha acesso local.

1. No painel Zero Trust confirme plano gratuito. Crie aplicação Access self-hosted para host específico, com política Allow apenas para seu e-mail/identidade (deny default). Nunca use Bypass/Everyone.
2. Crie Named Tunnel (não Quick Tunnel público) e instale cloudflared no PC conforme painel. Configure hostname para `http://127.0.0.1:8765` (biblioteca; não o renderizador/headless). Não exponha outros serviços nem use porta externa.
3. Configure Cache Rule Bypass Cache para esse hostname; o servidor também envia no-store/private. Verifique sessão anônima em janela privada: Access deve barrar, e a biblioteca também exige token próprio. Não envie token pelo URL.
4. Acesse pelo hostname autenticado. A biblioteca continuará transmitindo arquivos diretamente do PC, sem armazenamento em nuvem. Quando o PC estiver desligado, os downloads não funcionam. Não use Tunnel se o domínio exigir gasto.

[Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/get-started/) e [Publicar aplicações](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/).

## 6. Testes e limites

- Rodar `for f in tests/*.test.cjs; do node "$f" || exit 1; done` no Linux. Node 22.13+ (node:sqlite) e FFmpeg necessários.
- `npm --prefix automation/local install`, `npm --prefix automation/local exec -- playwright install chromium`, `node tests/automation-browser.cjs`: busca real, render completo e inspeção de mídia. CI adiciona job Linux separado e preserva toda matriz original.
- `node tests/browser.cjs`: teste manual/browser pré-existente com Playwright no repo e browsers instalados.
- Cloud D1/Workers e ChatGPT precisam de teste de aceitação após provisionamento. O SQLite local exercita queries e autenticação, não substitui teste real de Cloudflare. O teste headless real e a matriz de browsers do PR #2 passaram no GitHub Actions. O job cloud-worker também valida o bundle Wrangler e exercita D1 local no runtime Workers, sem tocar o banco remoto; consulte o resultado da execução mais recente antes do deploy.
- Automação suporta ASMR ou sem áudio; Real Music, Kinetic Music, importações de música e capas continuam no editor manual. A configuração de Core remoto inclui tipografia e geometria com rasterização local; máscaras de imagem/arte e desenho livre com imagem importada ficam no fluxo manual para não enviar mídia à nuvem. O replay exato da tipografia fica no disco e depende da fonte instalada no PC. O painel de automação usa JSON nativo e respeita os limites do contrato; não é uma cópia do editor.
- Biblioteca unificada por importação explícita de vídeos manuais já baixados (sem mudar o download manual). Exclusões ou mudanças efetuadas diretamente no sistema de arquivos não são refletidas automaticamente no catálogo remoto; o painel local valida existência e tamanho dos arquivos. A lista remota de metadados é limitada aos 100 mais recentes via API; a biblioteca em disco conserva todos. Não há postagem automática em redes sociais, nem armazenamento de arquivos em nuvem. Arquivos grandes via Tunnel dependem de limites de transporte do plano.
- Observe quotas e limpe metadados históricos no D1 quando necessário; não apague tarefas em andamento ou suas chaves de idempotência. A recuperação de job é por lease, não por checkpoint de frame: se render incompleto foi interrompido, ele é refeito.
