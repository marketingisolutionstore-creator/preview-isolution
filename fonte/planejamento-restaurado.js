(() => {
  const plan = DATA.planejamento;
  if (!plan) return;
  const terminal = document.createElement('a');
  terminal.href = '../../terminal.html';
  terminal.target = '_blank';
  terminal.rel = 'noopener';
  terminal.textContent = 'Terminal ↗';
  terminal.title = 'Abrir terminal simulado em outra aba';
  terminal.style.cssText = 'align-self:center;font-weight:800;font-size:13px;color:#81786F;text-decoration:none';
  document.querySelector('.nav').append(terminal);

  const postMap = Object.fromEntries(DATA.posts.map(p => [p.id, p]));
  const pubMap = Object.fromEntries(plan.publicacoes.map(p => [p.id, p]));
  const dayMap = Object.fromEntries(plan.dias.map(d => [d.data, d]));
  const videoMap = Object.fromEntries((DATA.videos || []).map(v => [v.id, v]));
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = value => new Date(value + 'T12:00:00Z').toLocaleDateString('pt-BR', {timeZone:'UTC'});
  const shortDate = value => value.slice(8,10) + '/' + value.slice(5,7);
  const publicationDays = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
  const publicationExceptionNote = (plan.excecoes_publicacao || []).map(rule=>'De '+date(rule.inicio)+' a '+date(rule.fim)+': estáticos em '+rule.feed_dias.map(day=>publicationDays[day]).join(', ')+'; vídeos em '+rule.reel_dias.map(day=>publicationDays[day]).join(', ')+', sempre às 19h.').join(' ');
  const storyPublicationGuide = "Na campanha de Natal, o feed alterna promoção TechMoove e produto. De 9 a 25/12, cada dia de promoção no feed tem 6 Stories: 2 da promoção e 4 de produtos. Cada dia de produto no feed tem 7 Stories: 1 da promoção e 6 de produtos, com 2 deles sobre o produto do feed. O segundo Story de cada par tem chamada para o WhatsApp.";
  const isPendingReel = p => p?.tipo === 'reel' && p.status === 'a_produzir' && p.tema_a_definir === true;
  const isPendingReelStory = s => s?.status_producao === 'aguardando_referencia' && isPendingReel(pubMap[s.publicacao]);
  const reelPendingNote = 'Aguardando referência escolhida pelo usuário. Tema, roteiro, legenda e chamadas serão definidos após a escolha.';
  const productionStatus = p => isPendingReel(p) ? 'Aguardando referência' : p.status === 'aguardando_importacao' ? 'Foto atual aguardando importação' : 'A produzir';
  const saoPauloClock = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  });
  function localTime() {
    const {year, month, day, hour} = Object.fromEntries(saoPauloClock.formatToParts(new Date()).map(part => [part.type, part.value]));
    return {today: `${year}-${month}-${day}`, hour: Number(hour)};
  }
  let clock = localTime();
  const relative = file => '../' + file;
  const modal = document.querySelector('#photo-modal');
  const routineStart = plan.rotina_stories?.inicio || plan.inicio;
  const blackCampaign = plan.campanha_esquenta_black;
  const storyExceptions = Object.fromEntries((plan.excecoes_stories || []).map(exception=>[exception.data,exception]));
  const storyNumber = s => s.ordem_no_dia || Number(s.id.match(/-S(\d+)$/)?.[1] || (dayMap[s.id.slice(0,10)]?.stories.findIndex(story=>story.id===s.id) ?? 0) + 1);
  const isPairedDay = day => Boolean(day && !(day.data >= '2026-12-07' && day.data <= '2026-12-25') && day.data>=routineStart && day.stories.length>0 && day.stories.length%2===0);
  const requestedDay = new URLSearchParams(location.search).get('dia');
  const initialStoryDay = dayMap[requestedDay] ? requestedDay : clock.today;
  const isCampaignStory = s => s.campanha === 'esquenta_black' || s.estilo_visual === 'campanha_black';
  let selectedDay = initialStoryDay;
  const storyMap = Object.fromEntries(plan.dias.flatMap(d => d.stories).map(s => [s.id, s]));
  const storageKey = plan.chave_rascunhos || ('isolution-story-drafts-v1-' + plan.inicio + '-' + plan.fim);
  const angles = {auto:'Automático · variar por Story',threequarter:'Vista em 3/4',macro:'Close dos detalhes',usage:'Produto em uso',top:'Vista de cima',hero:'Ângulo baixo em destaque'};
  const angleDirections = {threequarter:'Criar uma vista nova em 3/4, com o produto grande em primeiro plano e profundidade de campo.',macro:'Criar um macro ou close lateral de um detalhe real do produto, mudando o enquadramento e o ponto de vista.',usage:'Mostrar um modo de uso coerente com as fotos do produto, em uma composição nova; se esse uso não estiver comprovado, usar um novo ângulo de destaque sem inventar mecanismos.',top:'Criar uma vista de cima ou uma composição levemente diagonal, valorizando o produto e os detalhes confirmados.',hero:'Criar um ângulo baixo de destaque do produto, com iluminação trabalhada e enquadramento diferente das referências.'};
  let drafts = {}, persistenceAvailable = true;
  try {const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');if(saved && typeof saved === 'object' && !Array.isArray(saved))for(const [id,value] of Object.entries(saved)){if(value && typeof value === 'object'){const draft={};if(typeof value.text==='string')draft.text=value.text;if(Object.hasOwn(angles,value.angle))draft.angle=value.angle;drafts[id]=draft;}}}catch(error){persistenceAvailable=false;}
  const storyText = s => isPendingReelStory(s) ? '' : typeof drafts[s.id]?.text === 'string' ? drafts[s.id].text : s.texto;
  const storyAngle = s => drafts[s.id]?.angle || 'auto';
  const scheduledStorageKey = 'isolution-scheduled-publications-v1';
  const scheduleKey = p => p.data + ':' + p.id;
  function readScheduled(json) {
    const saved = JSON.parse(json || '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([,value]) => typeof value === 'boolean'));
  }
  let scheduledPosts = {}, scheduledPersistence = true;
  try {
    scheduledPosts = readScheduled(localStorage.getItem(scheduledStorageKey));
  } catch (error) {scheduledPersistence = false;}
  const missingMedia = message => '<div class="missing-media" role="img" aria-label="'+safe(message)+'"><strong>Aguardando importação</strong><span>'+safe(message)+'</span></div>';
  const sync = DATA.sincronizacao_continuidade;
  if(sync&&sync.status!=='concluida'){
    const banner=document.createElement('aside');banner.className='continuity-notice';banner.setAttribute('role','status');
    banner.innerHTML='<strong>Continuidade de 16/11 · importação pendente</strong><p>'+safe(sync.texto_aviso)+'</p><small>Semana de 16 a 22/11 atualizada pelo resumo. A agenda posterior ainda será reconciliada com o planejamento.json original.</small>';
    document.querySelector('main').prepend(banner);
  }
  const isScheduled = p => scheduledPosts[scheduleKey(p)] ?? (p.publicacao_confirmada === true);
  const isPublished = p => isScheduled(p) && (p.data < clock.today || (p.data === clock.today && clock.hour >= 19));
  const publicationStatus = p => !isScheduled(p) ? 'Não publicado' : isPublished(p) ? 'Publicado' : 'Programado';
  const statusBadge = p => '<span class="plan-status '+(isPublished(p)?'ready':'pending')+'" data-publication-status="'+safe(p.id)+'">'+publicationStatus(p)+'</span>';
  const productionBadge = p => p.status === 'pronto' ? '' : '<span class="plan-status pending">'+productionStatus(p)+'</span>';
  function schedulingControl(id) {
    const p=pubMap[id];if(!p)return '';
    return '<label class="scheduling-check'+(isScheduled(p)?' is-scheduled':'')+'"><input type="checkbox" data-scheduled="'+safe(id)+'" aria-label="Já programado: '+safe(p.titulo)+', '+date(p.data)+' às 19h"'+(isScheduled(p)?' checked':'')+'><span>Já programado</span></label>';
  }
  window.schedulingControl=schedulingControl;
  function syncPublicationStatuses() {
    document.querySelectorAll('[data-publication-status]').forEach(el=>{
      const p=pubMap[el.dataset.publicationStatus];if(!p)return;
      const label=publicationStatus(p);
      if(el.textContent!==label)el.textContent=label;
      if(el.classList.contains('plan-status')){
        el.classList.toggle('ready',isPublished(p));
        el.classList.toggle('pending',!isPublished(p));
      }
    });
  }
  window.syncPublicationStatuses=syncPublicationStatuses;
  function syncScheduled() {
    const previousDay=clock.today;
    clock=localTime();
    if(selectedDay===previousDay && clock.today!==previousDay)showStoryDay(clock.today);
    document.querySelectorAll('[data-scheduled]').forEach(input=>{
      const p=pubMap[input.dataset.scheduled];if(!p)return;
      input.checked=isScheduled(p);input.closest('.scheduling-check').classList.toggle('is-scheduled',input.checked);
    });
    document.querySelectorAll('[data-schedule-entry]').forEach(el=>el.classList.toggle('is-scheduled',isScheduled(pubMap[el.dataset.scheduleEntry])));
    syncPublicationStatuses();
    const published=plan.publicacoes.filter(isPublished).length;
    const scheduled=plan.publicacoes.filter(isScheduled).length-published;
    const summary=document.querySelector('[data-scheduling-summary]');
    const totals=`${scheduled} ${scheduled===1?'programada':'programadas'} · ${published} ${published===1?'publicada':'publicadas'}`;
    if(summary.textContent!==totals)summary.textContent=totals;
    document.querySelector('[data-scheduling-note]').textContent=scheduledPersistence?'Marque “Já programado” depois de agendar a postagem. A partir das 19h, o status muda para “Publicado” no preview. As marcações ficam neste navegador.':'O navegador não permitiu salvar as marcações. Elas valem enquanto esta página estiver aberta.';
  }
  function setScheduled(id,checked) {
    const p=pubMap[id];if(!p)return;
    if(checked===(p.publicacao_confirmada===true))delete scheduledPosts[scheduleKey(p)];else scheduledPosts[scheduleKey(p)]=checked;
    try {localStorage.setItem(scheduledStorageKey,JSON.stringify(scheduledPosts));scheduledPersistence=true;}catch(error){scheduledPersistence=false;}
    syncScheduled();
  }
  // Alterações em outra aba do mesmo site também atualizam as marcações abertas.
  window.addEventListener('storage',event=>{
    if(event.key!==scheduledStorageKey&&event.key!==null)return;
    try {
      scheduledPosts=readScheduled(event.newValue);
      syncScheduled();
    } catch(error) {/* Preservar o estado atual se outra aba gravar um valor inválido. */}
  });
  function productionCover(large = false, awaitingReference = false) {
    return '<span class="production-cover' + (large ? ' large' : '') + '" role="img" aria-label="'+(awaitingReference?'Reel aguardando referência':'Reel em produção')+'"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 13h22v14H5zM4 7l21-4 2 6-21 4z"/><path d="m10 6 4 5m3-7 4 5M5 18h22"/><path d="m14 20 5 3-5 3z"/></svg>' + (large ? '<span>'+(awaitingReference?'Aguardando referência':'Em produção')+'</span>' : '') + '</span>';
  }
  function syncDraft(id) {
    const s=storyMap[id],text=storyText(s),custom=text!==s.texto;
    document.querySelectorAll('[data-story-editor]').forEach(el=>{if(el.dataset.storyEditor===id&&el.value!==text)el.value=text;});
    document.querySelectorAll('[data-story-angle]').forEach(el=>{if(el.dataset.storyAngle===id)el.value=storyAngle(s);});
    document.querySelectorAll('[data-story-copy]').forEach(el=>{if(el.dataset.storyCopy===id)el.textContent=text;});
    document.querySelectorAll('[data-story-draft-status]').forEach(el=>{if(el.dataset.storyDraftStatus===id)el.textContent=!text.trim()?'Digite o texto do Story.':custom?'Texto personalizado'+(persistenceAvailable?' · salvo neste navegador':''):'Texto sugerido';});
    document.querySelectorAll('[data-story-length]').forEach(el=>{if(el.dataset.storyLength===id)el.textContent=Array.from(text).length+' caracteres';});
    document.querySelectorAll('[data-copy-story],[data-generate-prompt]').forEach(el=>{if(el.dataset.copyStory===id||el.dataset.generatePrompt===id){el.disabled=!text.trim();el.classList.remove('done');el.textContent=el.hasAttribute('data-generate-prompt')?'Gerar prompt':'Copiar texto';}});
    document.querySelectorAll('[data-reset-story]').forEach(el=>{if(el.dataset.resetStory===id)el.disabled=!custom;});
  }
  function setDraft(id, field, value) {
    const s=storyMap[id];if(!s)return;const draft={...(drafts[id]||{})};
    if((field==='text'&&value===s.texto)||(field==='angle'&&value==='auto'))delete draft[field];else draft[field]=value;
    if(Object.keys(draft).length)drafts[id]=draft;else delete drafts[id];
    try {localStorage.setItem(storageKey,JSON.stringify(drafts));persistenceAvailable=true;}catch(error){persistenceAvailable=false;}
    syncDraft(id);
  }
  function referenceLine(file) {
    const resources=DATA.recursos_stories,local=resources.raiz_local+'/'+file;
    return '- "'+local+'"'+(location.protocol==='https:'||location.protocol==='http:'?'\n  URL da mesma referência: '+new URL(relative(file),location.href).href:'');
  }
  function buildStoryPrompt(id) {
    if(isPendingReelStory(storyMap[id]))return 'Reserva de Story do Reel · tema a definir.\n'+reelPendingNote+'\nStory: '+id;
    const pendingStory=storyMap[id];if(pendingStory?.status_producao==='aguardando_importacao')return 'Arte e texto originais aguardando importação do pacote atualizado. Não recriar nem usar versão antiga.\nStory: '+id+'\nArquivo esperado: '+(pendingStory.arte_esperada_do_pacote||'foto atual do produto')+'\n'+pendingStory.texto;
    const s=storyMap[id];if(!s)throw Error('Story não encontrado.');
    const text=storyText(s);if(!text.trim())throw Error('Escreva o texto do Story antes de gerar o prompt.');
    if(s.estilo_visual==='campanha_black')return [
      'Crie UMA arte final de Instagram Story para a iSolution, em português, vertical 9:16, 1080 × 1920 px, pronta para publicar.',
      'CONTEXTO\nCampanha Esquenta Black, exclusivamente nos Stories. Data do roteiro: '+date(s.id.slice(0,10))+'. '+s.horario+' · '+s.fase+'.',
      'TEXTO EXATO PARA APARECER NA ARTE\n'+text+'\nFIM DO TEXTO EXATO',
      s.status_producao==='aguardando_oferta'?'ETAPA PENDENTE — NÃO FINALIZAR UMA OFERTA AINDA\nEste slot aguarda a escolha do produto, as referências reais e a condição comercial aprovada. Solicitar essas informações antes de produzir ou finalizar a arte da oferta. O texto acima é o roteiro atual e pode ser editado pelo usuário. Não gerar com placeholders nem presumir que uma oferta já foi aprovada.':'',
      'Usar literalmente o texto acima, com acentos e quebras de linha. Não resumir, reescrever, trocar palavras nem acrescentar preços, percentuais, descontos, prazos, condições ou promessas. O catálogo recebido define os produtos da campanha; os descontos e condições de cada oferta ainda aguardam aprovação. Não anunciar condições inventadas.',
      s.produtos_campanha?.length?'DIREÇÃO CRIATIVA — ESQUENTA BLACK COM PRODUTOS\nComposição editorial fotográfica em tela cheia, preto, bege-claro e dourado. Usar somente os produtos selecionados, FORA DAS EMBALAGENS, apoiados com sombras de contato na parte inferior. Preservar as cores reais e a geometria documentada. Manter o texto em área limpa com contraste adequado ao fundo descrito, margens amplas e bom respiro. Sem pessoas, loja fictícia ou produtos extras. '+s.visual+' '+s.instrucoes_produtos:'DIREÇÃO CRIATIVA — ESQUENTA BLACK\nCriar uma composição gráfica impactante, criativa, profissional e sofisticada, com fundo em tela cheia preto, bege-claro e dourado. Alternar contraste, luz, textura sutil e composição entre as peças; sem reproduzir uma arte anterior apenas trocando o texto. Não inserir produtos, embalagens, pessoas ou fotos da loja. '+s.visual,
      s.produtos_campanha?.length?'PRODUTOS SELECIONADOS DA PLANILHA — abrir as fotos; as embalagens servem somente como referência\n'+s.produtos_campanha.map(p=>p.produto+' · SKU '+p.sku+' · '+p.celulas_identificacao+'\n'+referenceLine(p.referencia)).join('\n'):'',
      'DIAGRAMAÇÃO\nTítulo Montserrat ExtraBold e corpo Montserrat Regular. Tipografia em escala moderada, com hierarquia clara, boa leitura e bastante respiro. Valorizar palavras do texto exato com dourado ou contraste, sem multiplicar fontes. Manter o texto nas margens de segurança do Instagram. Sem molduras, cards ou elementos de interface. Somente @isolution como assinatura; sem logotipo ou monograma da loja.',
      'INTERAÇÃO PLANEJADA\n'+s.interacao+' Deixar espaço para o recurso nativo do Instagram, sem desenhar botões ou stickers falsos.',
      'EXEMPLOS DE ESTILO\nDireção editorial iSolution: preto profundo, bege-claro, branco e dourado; tipografia refinada, títulos moderados e composição com respiro. Os exemplos orientam somente paleta, tipografia e acabamento; não copiar seus produtos ou textos.\n'+(DATA.recursos_stories?.referencias_estilo||[]).map(referenceLine).join('\n'),
      s.arte_final?'ARTE EXISTENTE DE REFERÊNCIA — abrir antes de gerar\n'+referenceLine(s.arte_final):'',
      'Use a ferramenta de geração de imagens e entregue a arte final como imagem. Não imprimir nomes de arquivos, data do roteiro nem estas instruções.'
    ].filter(Boolean).join('\n\n');
    if(s.estilo_visual==='frame_revisado')return [
      'Edite UMA arte final de Instagram Story da iSolution, em português, vertical 9:16, 1080 × 1920 px, pronta para publicar.',
      'CONTEXTO\nData do roteiro: '+date(s.id.slice(0,10))+'. '+s.horario+' · '+s.fase+'. Chamada do Reel.',
      'TEXTO EXATO PARA APARECER NA ARTE\n'+text+'\nFIM DO TEXTO EXATO',
      'Usar literalmente o texto acima, com acentos e quebras de linha. Não acrescentar outros textos, preços, promessas, logotipos ou monogramas.',
      'ARTE REVISADA FORNECIDA — abrir antes de editar\n'+referenceLine(s.referencia||s.arte_final),
      'PRESERVAR A COMPOSIÇÃO APROVADA\nEditar a arte fornecida, preservando o cenário real, as pessoas, roupas, enquadramento e fotografia. Manter a tipografia, a escala moderada dos títulos, a hierarquia, o bom respiro e a paleta já aprovados. Ajustar a diagramação somente para acomodar o texto exato, sem inventar cenas ou alterar as pessoas. '+s.visual,
      'DIREÇÃO GRÁFICA\nIdentidade iSolution: branco, bege-claro, dourado e preto. Título Montserrat ExtraBold e corpo Montserrat Regular. Fotografia até as quatro bordas, sem moldura. Margens de segurança para a interface do Instagram e somente @isolution como assinatura.',
      'INTERAÇÃO PLANEJADA\n'+s.interacao+' Não desenhar controles, player, botões ou stickers falsos.',
      'EXEMPLOS DE ESTILO\nA própria arte revisada acima é a referência principal de composição, fotografia, tipografia e acabamento. Preservar sua direção visual.',
      'Use a ferramenta de edição de imagens e entregue a arte final como imagem. Não imprimir nomes de arquivos, data do roteiro nem estas instruções.'
    ].join('\n\n');
    if(['clean','chamada_tipografica'].includes(s.estilo_visual))return [
      'Crie UMA arte final de Instagram Story para a iSolution, em português, vertical 9:16, 1080 × 1920 px, pronta para publicar.',
      'CONTEXTO\nData do roteiro: '+date(s.id.slice(0,10))+'. '+s.horario+' · '+s.fase+'. Chamada do Reel: '+(s.tema_reel||pubMap[s.publicacao]?.titulo||'conteúdo da iSolution')+'.',
      'TEXTO EXATO PARA APARECER NA ARTE\n'+text+'\nFIM DO TEXTO EXATO',
      'Usar literalmente o texto acima, com acentos e quebras de linha. Não acrescentar outros textos, preços, promessas, logotipos ou monogramas.',
      'FUNDO CLEAN — SEM FRAMES\n'+s.visual+' Não usar fotografias, imagens de produtos, pessoas, loja ou quadros do vídeo. O fundo deve preencher a tela inteira; sem moldura nem foto centralizada.',
      'DIREÇÃO GRÁFICA\nIdentidade iSolution: branco, bege-claro, dourado e preto. Título Montserrat ExtraBold e corpo Montserrat Regular, em tamanhos moderados, com hierarquia clara, leitura confortável e bom respiro. Manter margens de segurança. Somente @isolution como assinatura.',
      'INTERAÇÃO PLANEJADA\n'+s.interacao+' Deixar espaço para o recurso nativo do Instagram; não desenhar botões, molduras de player, controles, lembretes ou stickers falsos.',
      s.arte_final?'REFERÊNCIA DA COMPOSIÇÃO CLEAN — abrir antes de gerar\n'+referenceLine(s.arte_final):'',
      'EXEMPLOS DE ESTILO\n'+(s.arte_final?'Usar a composição clean acima para paleta, tipografia e acabamento.':'Seguir a identidade iSolution descrita neste prompt: branco, bege-claro, dourado e preto, Montserrat e composição com respiro.')+' Preservar o fundo clean; não adicionar quadros, cenas do vídeo, pessoas ou produtos sem aprovação.',
      'Use a ferramenta de geração de imagens e entregue a arte final como imagem. Não imprimir nomes de arquivos, data do roteiro nem estas instruções.'
    ].filter(Boolean).join('\n\n');
    const p=postMap[s.post_id],pub=pubMap[s.publicacao],resources=DATA.recursos_stories;
    const images=s.referencias_visuais?.length?s.referencias_visuais:p?(p.imagens||[{arquivo:p.arquivo,descricao:'Foto do produto'}]):[{arquivo:s.referencia,descricao:'Quadro de referência do Reel'}];
    const selected=images.find(i=>i.arquivo===s.referencia)||images[0];
    const number=storyNumber(s);
    const chosen=storyAngle(s)==='auto'?(Object.hasOwn(angleDirections,s.angulo_sugerido)?s.angulo_sugerido:['threequarter','macro','usage'][(number-1)%3]):storyAngle(s);
    const sequenceDirection=s.id.includes('-JBL6-')?'DIREÇÃO DA SEQUÊNCIA DE SEIS STORIES\nVariar ambientes e ângulos: interior neutro sem expositor de capinhas, bolsa, caminho arborizado, sala, mesa e trabalho. Fotografias realistas, com exatamente duas conchas ligadas por um arco contínuo. '+(chosen==='usage'?'Pessoa adulta usando o fone SOBRE AS ORELHAS, vista EXCLUSIVAMENTE POR TRÁS; não mostrar rosto nem perfil, nem em reflexos. Arco apoiado na cabeça, conchas ajustadas às orelhas.':'Fone DEITADO e apoiado no ambiente escolhido, com sombra de contato; sem flutuar nem ficar equilibrado em pé.')+' Preservar a estrutura documentada na caixa. Usar fontes em escala intermediária: títulos 50–56 px, corpo 36–40 px e números até 50 px na escala 1080×1920. Manter leitura confortável e bom respiro. Somente @isolution como assinatura; não incluir wordmark, logotipo ou monograma da loja.':'';
    const brand=p&&/techmoove/i.test(p.produto)?'Paleta da publicação dedicada à TechMoove: taupe/cinza da marca, branco e preto; preservar as cores reais do produto.':'Identidade iSolution: branco, bege-claro, dourado e preto, preservando as cores reais do produto.';
    const specs=s.ficha_tecnica||p?.ficha_tecnica;
    const packagingUse=specs?.uso_referencias_embalagem||'Abrir para conferir modelo e recursos; não usar a foto da caixa no lugar da cena do produto nem imprimir etiquetas, códigos ou preços.';
    const productFacts=specs?'DADOS CONFERIDOS DO PRODUTO — contexto para representar a peça corretamente; imprimir somente o texto exato solicitado acima\nFonte: '+specs.origem+'\n'+specs.informacoes_confirmadas.map(item=>'- '+item).join('\n')+'\nCondições e limites: '+specs.condicoes.join(' ')+(specs.referencias_embalagem.length?'\nEMBALAGENS E VISTAS DO PRODUTO\n'+packagingUse+'\n'+specs.referencias_embalagem.map(referenceLine).join('\n'):''):'';
    return [
      'Crie UMA arte final de Instagram Story para a iSolution, em português, vertical 9:16, 1080 × 1920 px, pronta para publicar.',
      'CONTEXTO\nData do roteiro: '+date(s.id.slice(0,10))+'. Story '+storyNumber(s)+' · '+s.horario+' · '+s.fase+'.\n'+(s.tipo==='produto'?'Produto: '+(s.tema_produto||p?.produto||'produto da iSolution')+'.':'Tema do Reel: '+(pub?.titulo||'conteúdo da iSolution')+'. Usar o quadro fornecido como referência; não inventar um produto que não esteja documentado.'),
      'TEXTO EXATO PARA APARECER NA ARTE\n'+text+'\nFIM DO TEXTO EXATO',
      'Usar literalmente o texto acima, com acentos e quebras de linha. Não resumir, reescrever, trocar palavras nem acrescentar preços, promessas, legendas ou avisos que não foram pedidos. As instruções de visual e interação abaixo são orientação de composição, não texto adicional para imprimir.',
      'FOTO EM TELA CHEIA\nA fotografia e seu ambiente devem preencher toda a tela até as quatro bordas. Produto grande e protagonista; sem bordas brancas, molduras, cards, cartelas, colagens ou foto pequena centralizada. Integrar o texto ao espaço negativo da própria cena fotográfica, com contraste e bom respiro.',
      s.tipo==='reel'?'QUADRO REAL DO REEL\nUsar o arquivo original e um quadro próximo de '+s.frame_segundos+' segundos como referência. Preservar pessoas e cenário reais; não inventar novos ângulos ou outra cena, nem simular a interface. '+s.visual:'NOVO ÂNGULO E NOVA COMPOSIÇÃO\n'+angleDirections[chosen]+'\nGerar uma cena nova baseada nas fotos do produto. Variar ângulo, distância da câmera, luz e enquadramento em relação às outras artes da sequência; não reutilizar um Story anterior apenas trocando o texto. Para esta peça, '+(number%2===0?'preferir fundo escuro com textura e luz de recorte.':'preferir uma composição clara e quente, com sombras e profundidade, alternando com as peças escuras da sequência.'),
      'FIDELIDADE AO PRODUTO\nA referência principal é a vista “'+(selected.descricao||'produto')+'”. Preservar modelo, cor, textura, proporções, botões, recortes, câmeras, anéis, dobradiças, alças e marcas reais que aparecem nas fotos. Manter a presença ou ausência do iPhone conforme essa vista. As outras fotos servem para conferir a geometria e os modos de uso. Não inventar mecanismos, materiais, características ou compatibilidade.',
      s.tipo==='produto'?'Se houver um iPhone encaixado e a traseira translúcida da capinha estiver visível, a logo original da Apple deve aparecer no próprio aparelho, na posição e escala do modelo. Respeitar a tonalidade do plástico, a perspectiva do iPhone e a oclusão natural do aro.':'',
      'DIREÇÃO GRÁFICA\n'+brand+' Título em Montserrat ExtraBold e corpo em Montserrat Regular, em tamanhos moderados e legíveis. Margens de segurança para a interface do Instagram. Manter @isolution de forma discreta, sem logotipo ou monograma da loja. Não criar botões falsos, números de telefone, QR codes ou stickers fictícios.\nObjetivo visual do roteiro: '+s.visual+'\nInteração planejada: '+s.interacao+' Não desenhar a interface de um sticker; deixar espaço fotográfico para adicioná-lo no Instagram, se necessário.',
      'FOTOS DO PRODUTO / CONTEÚDO — abrir antes de gerar\n'+referenceLine(selected.arquivo)+'\n'+images.filter(i=>i.arquivo!==selected.arquivo).map(i=>referenceLine(i.arquivo)+' · '+i.descricao).join('\n'),
      s.instrucoes_referencia?'PRIORIDADE DAS REFERÊNCIAS — orientação específica deste Story\n'+s.instrucoes_referencia:'',
      productFacts,
      sequenceDirection,
      'EXEMPLOS DE ESTILO — usar somente para composição, fotografia em tela cheia, tipografia e acabamento; não copiar os produtos desses exemplos nem seus textos\n'+resources.referencias_estilo.map(referenceLine).join('\n'),
      'Se representar a loja ou bancada real, consultar "'+resources.referencia_ambientes+'" e abrir as fotos pertinentes, preservando a distinção dos ambientes. Um cenário editorial não deve ser apresentado como registro da loja real.',
      'Abra as referências, use a ferramenta de geração de imagens e entregue a arte final como imagem. Se alguma referência estiver indisponível, peça o arquivo correspondente em vez de inventar o produto. Não imprimir os nomes dos arquivos, a data do roteiro nem estas instruções na arte.'
    ].join('\n\n');
  }
  window.buildStoryPrompt=buildStoryPrompt;


  function planCard(p) {
    return '<article class="calendar-entry'+(isScheduled(p)?' is-scheduled':'')+'" data-schedule-entry="'+p.id+'"><button class="calendar-card plan-card" data-plan="' + p.id + '" aria-label="Ver roteiro de ' + safe(p.titulo) + ', ' + date(p.data) + ', às 19h">' +
      (p.imagem_pendente?missingMedia(p.imagem_pendente):p.status==='a_produzir'?productionCover(false,isPendingReel(p)):'<img src="' + relative(p.capa) + '" alt="">')+'<span class="plan-card-text"><small>' + safe(p.dia.replace('-feira','')) + ' · ' + shortDate(p.data) + ' · 19h</small>' +
      '<strong>' + safe(p.titulo) + '</strong><span class="plan-card-format">' + safe(p.formato) + '</span>'+statusBadge(p)+productionBadge(p)+'</span></button><div class="calendar-check">'+schedulingControl(p.id)+'</div></article>';
  }

  document.querySelector('#calendar-grid').innerHTML = DATA.calendario.map(w => '<section class="calendar-week"><div class="calendar-week-title"><strong>Semana ' + w.semana + '</strong><span>' + shortDate(w.inicio) + ' a ' + shortDate(w.fim) + '</span></div><div class="week-cards">' + w.publicacoes.map(id => planCard(pubMap[id])).join('') + '</div></section>').join('');
  const schedulingProgress=document.createElement('div');schedulingProgress.className='scheduling-progress';
  schedulingProgress.innerHTML='<strong data-scheduling-summary role="status" aria-live="polite"></strong><p data-scheduling-note></p>';
  document.querySelector('#calendar-grid').before(schedulingProgress);
  document.querySelectorAll('[data-scheduling-slot]').forEach(el=>el.innerHTML=schedulingControl(el.dataset.schedulingSlot));

  function storyArtwork(s) {
    const file = relative(s.arte_final);
    return '<div class="story-final"><a class="story-art-link" href="' + safe(file) + '" target="_blank" rel="noopener" aria-label="Abrir arte do Story ' + safe(storyNumber(s)) + '"><img src="' + safe(file) + '" alt="Arte final do Story ' + safe(storyNumber(s)) + ' de ' + date(s.id.slice(0,10)) + '" loading="lazy"></a><div class="story-art-meta"><span>Arte final</span><a class="download" href="' + safe(file) + '" download>Baixar arte ↗</a></div></div>';
  }

  const grayCaseOriginals = [
    {arquivo:'referencias-produtos/P02/2026-11-25-fotos-reais/foto-04.jpeg', descricao:'Foto enviada · traseira'},
    {arquivo:'referencias-produtos/P02/2026-11-25-fotos-reais/foto-02.jpeg', descricao:'Foto enviada · lateral'}
  ];
  const darkCherryOriginals = [
    {arquivo:'referencias-produtos/P05/2026-11-23/caixa-01.png', descricao:'Foto enviada · embalagem'},
    {arquivo:'../midia/referencias-originais/aeroguard-ultra-dark-cherry-aro-aberto.jpg', descricao:'WiWU · imagem oficial do aro aberto'}
  ];

  function storyOriginalPhotos(story) {
    let photos = story.referencias_visuais?.filter(photo => photo.tipo === 'referencia_primaria_produto_real');
    if (story.post_id === 'P02' && story.referencia?.startsWith('../midia/produtos/p02-cinza-')) photos = grayCaseOriginals;
    if (story.post_id === 'P37') photos = darkCherryOriginals;
    if (!photos?.length) return '';

    const images = photos.map(photo => {
      const file = safe(relative(photo.arquivo));
      const caption = safe(photo.descricao || 'Foto enviada');
      return '<a href="'+file+'" target="_blank" rel="noopener"><img src="'+file+'" alt="" loading="lazy"><span>'+caption+'</span></a>';
    }).join('');
    return '<details class="story-original-photos"><summary>Ver foto original</summary><div>'+images+'</div></details>';
  }

  function storyCard(s, compact = false) {
    const campaign=isCampaignStory(s),product=postMap[s.post_id],day=dayMap[s.id.slice(0,10)];
    const pairNumber=s.par_produto ?? (isPairedDay(day)?Math.floor(day.stories.findIndex(story=>story.id===s.id)/2)+1:null);
    if(isPendingReelStory(s))return '<article data-story-id="'+safe(s.id)+'" class="story-card'+(compact?' compact':'')+'"><div class="story-head"><span class="small-label">Story '+storyNumber(s)+'</span><strong>'+safe(s.horario)+'</strong></div><p class="story-subject">'+(pairNumber?'Par '+pairNumber+' · ':'')+'Reel · tema a definir</p><h3>'+safe(s.fase)+'</h3><p class="story-flex"><strong>Aguardando referência</strong></p><p class="story-direction">'+safe(s.observacao_producao||reelPendingNote)+'</p></article>';
    const image = s.status_producao==='aguardando_importacao' ? missingMedia('Arte pronta no outro computador. Arquivos e texto exato ainda não importados.') : s.arte_final ? storyArtwork(s) : compact ? '' : campaign ? '<div class="campaign-art-placeholder"><span>Esquenta Black</span><strong>'+(s.status_producao==='aguardando_oferta'?'Oferta a definir':'Arte a produzir')+'</strong><small>Direção gráfica · preto, bege e dourado</small></div>' : s.referencia ? '<div class="story-visual">' + (s.post_id ? '<button class="open-photo" data-post="' + safe(s.post_id) + '" aria-label="Ver referência do produto"><img src="' + safe(relative(s.referencia)) + '" alt="Referência visual do produto"></button>' : '<img src="' + safe(relative(s.referencia)) + '" alt="Referência visual do conteúdo">') + '<span>Referência visual</span></div>' : '';
    const text=storyText(s),angle=storyAngle(s),custom=text!==s.texto;
    const anglePicker=campaign||['clean','chamada_tipografica','frame_revisado'].includes(s.estilo_visual)?'':'<label class="story-angle-label" for="story-angle-'+s.id+'">Ângulo da foto</label><select class="story-angle" id="story-angle-'+s.id+'" data-story-angle="'+s.id+'">'+Object.entries(angles).map(([value,label])=>'<option value="'+value+'"'+(value===angle?' selected':'')+'>'+label+'</option>').join('')+'</select>';
    const editor=compact?'<div class="story-text" data-story-copy="'+s.id+'">'+safe(text)+'</div>':'<label class="story-editor-label" for="story-text-'+s.id+'">Texto do Story <span>Edite se quiser</span></label><textarea class="story-text-editor" id="story-text-'+s.id+'" data-story-editor="'+s.id+'" rows="7">'+safe(text)+'</textarea><div class="story-editor-meta"><span data-story-draft-status="'+s.id+'">'+(custom?'Texto personalizado':'Texto sugerido')+'</span><span data-story-length="'+s.id+'">'+Array.from(text).length+' caracteres</span></div>'+anglePicker;
    const productionNote=s.status_producao==='aguardando_importacao'?'<p class="story-flex import-pending"><strong>Não é uma nova produção.</strong> Aguardando o pacote completo com a versão já trabalhada no outro PC.</p>':campaign?'<p class="story-flex campaign-pending"><strong>'+(blackCampaign?.catalogo_produtos?'Descontos e condições a definir.':'Produtos, descontos e condições a definir.')+'</strong> '+(s.arte_final?'Arte disponível para o aquecimento da campanha.':s.status_producao==='aguardando_oferta'?'Aguardar produto, fotos e oferta aprovados para finalizar o roteiro e produzir a arte.':'Arte a produzir; o texto pode ser ajustado abaixo.')+'</p>':s.status_producao==='aguardando_fotos'?'<p class="story-flex"><strong>Aguardando fotos do produto e da caixa.</strong> Texto inicial; completar as informações após conferir as imagens.</p>':s.estilo_visual==='frame_revisado'?'<p class="story-flex">Arte revisada · preservar a cena e a composição aprovadas.</p>':!s.arte_final&&s.status_producao==='a_produzir'?'<p class="story-flex">Arte a produzir · roteiro disponível.</p>':s.tipo==='reel'&&!s.arte_final?'<p class="story-flex">Roteiro definido · seguir a referência indicada.</p>':'';
    const subject=campaign?'Campanha · Esquenta Black':s.tipo==='reel'?(s.tema_reel||pubMap[s.publicacao]?.titulo||'Reel da iSolution'):(s.tema_produto||product?.produto);
    return '<article data-story-id="' + safe(s.id) + '" class="story-card' + (compact ? ' compact' : '') + (campaign?' campaign-story':'') + '"><div class="story-head"><span class="small-label">Story ' + storyNumber(s) + '</span><strong>' + safe(s.horario) + '</strong></div>'+(subject?'<p class="story-subject">'+(pairNumber?'Par '+pairNumber+' · ':'')+safe(subject)+'</p>':'')+'<h3>' + safe(s.fase) + '</h3>' + image + storyOriginalPhotos(s) + productionNote + editor + '<p class="story-direction"><strong>Visual:</strong> ' + safe(s.visual) + '</p><p class="story-direction"><strong>Interação:</strong> ' + safe(s.interacao) + '</p>' + (s.link_sticker ? '<div class="actions"><a class="download" href="'+safe(s.link_sticker)+'" target="_blank" rel="noopener">Link do sticker de WhatsApp ↗</a></div>' : '') + (s.flexivel ? '<p class="story-flex">Espaço flexível para promoção ou aviso confirmado. Na ausência, use o texto acima.</p>' : '') + '<div class="story-actions">'+(!compact?'<button class="copy generate-prompt" data-generate-prompt="'+s.id+'"'+(!text.trim()?' disabled':'')+'>Gerar prompt</button>':'')+'<button class="copy" data-copy-story="'+s.id+'"'+(!text.trim()?' disabled':'')+'>Copiar texto</button></div>'+(!compact?'<button class="text-button reset-story" data-reset-story="'+s.id+'"'+(!custom?' disabled':'')+'>Restaurar sugestão</button>':'')+'</article>';
  }

  document.querySelector('#stories').innerHTML = '<div class="stories-library"><span class="small-label">Stories todos os dias</span><h2>Um roteiro para cada dia.</h2><p class="note">' + date(plan.inicio) + ' a ' + date(plan.fim) + ' · ' + plan.resumo.dias + ' dias · ' + plan.resumo.stories + ' Stories.<br>'+safe(storyPublicationGuide)+' Veja os horários de cada sequência na data escolhida.</p>'+'<div class="story-toolbar"><button class="date-arrow" id="previous-story-day" aria-label="Dia anterior">←</button><label for="story-date">Escolher data<input id="story-date" type="date"></label><button class="date-arrow" id="next-story-day" aria-label="Próximo dia">→</button><button class="copy" id="copy-story-day">Copiar roteiro do dia</button></div><div id="stories-day"></div><p class="planning-note">Promoções, preços, condições e horários especiais entram somente quando confirmados. Use os espaços flexíveis indicados no roteiro para esses avisos.</p><div class="actions"><a class="download" download href="../../fonte/roteiro-restaurado.md">Baixar roteiro de dezembro ↗</a></div></div>';

  const promptGuide=document.createElement('p');promptGuide.className='prompt-guide';promptGuide.innerHTML='Edite o texto e escolha um ângulo, quando disponível. Clique em <strong>Gerar prompt</strong> para copiar as instruções e colar no chat. Produtos usam fotografia em tela cheia; a campanha tem direção gráfica própria e as chamadas dos vídeos prontos seguem a referência aprovada. Reels sem tema aguardam referência escolhida pelo usuário. Todas as artes são 9:16. Suas alterações ficam neste navegador.';document.querySelector('#stories .story-toolbar').before(promptGuide);
  function showStoryDay(value) {
    const picker = document.querySelector('#story-date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))) {
      picker.value = selectedDay;
      return;
    }
    selectedDay = value;
    const d = dayMap[value];
    picker.value = value;
    document.querySelector('#previous-story-day').disabled = value <= plan.inicio;
    document.querySelector('#next-story-day').disabled = value >= plan.fim;
    document.querySelector('#copy-story-day').disabled = !d;
    const panel = document.querySelector('#stories-day');
    if (!d) {
      panel.innerHTML = '<div class="stories-day-heading"><h3>'+date(value)+'</h3><p>Nenhum Story planejado para esta data.</p></div>';
      return;
    }
    const p = pubMap[d.publicacao];
    const campaignCount=d.stories.filter(isCampaignStory).length,reelCount=d.stories.filter(s=>s.tipo==='reel').length,hasCampaign=campaignCount>0,pairCount=d.stories.length/2;
    const distribution=d.pares_de_produtos ? d.stories.filter(story=>story.par_produto).length+' Stories de produto em '+d.pares_de_produtos+' pares'+(d.data <= '2026-12-25' ? ' · '+d.stories.filter(story=>story.promocao_natal).length+' de Natal' : ' · 1 de atendimento') : isPairedDay(d)?({3:'Três',4:'Quatro'}[pairCount]||pairCount)+' pares'+(hasCampaign?' · '+campaignCount+' Stories Esquenta Black + '+(d.stories.length-campaignCount)+' Stories dos demais conteúdos':reelCount?' · '+(d.stories.length-reelCount)+' Stories de produtos + '+reelCount+(d.stories.filter(isPendingReelStory).length===reelCount?' reservas do Reel':' chamadas do Reel'):' · '+d.stories.length+' Stories'):'';
    panel.innerHTML = '<div class="stories-day-heading"><h3>' + safe(d.dia) + ' · ' + date(value) + ' · ' + (d.reservas_nao_produzir?d.artes_previstas_nesta_entrega+' Stories prontos · '+d.reservas_nao_produzir+' reservas do Reel':d.stories.length+' Stories') + '</h3>'+(distribution?'<span class="story-day-distribution">'+distribution+'</span>':'') + (p ? '<p>Feed às 19h · '+statusBadge(p)+' · <button class="text-button" data-plan="' + p.id + '">' + safe(p.titulo) + ' ↗</button></p>' : hasCampaign?'<p>Campanha exclusiva nos Stories · sem publicação extra no feed.</p>':'<p>Dia sem post no feed · outros produtos, interação e consultas.</p>') + (d.observacao?'<p class="story-direction">'+safe(d.observacao)+'</p>':'') + '</div><div class="story-grid'+(isPairedDay(d) || d.stories.some(story => story.promocao_natal) ? ' paired-stories' : '')+'">' + d.stories.map(s => storyCard(s)).join('') + '</div>';
  }
  window.showStoryDay = showStoryDay;
  showStoryDay(initialStoryDay);
  document.querySelector('[data-tab="stories"]').addEventListener('click', () => {
    syncScheduled();
    if(selectedDay!==clock.today)showStoryDay(clock.today);
  });
  document.querySelector('#story-date').addEventListener('change', e => showStoryDay(e.target.value));
  function changeDay(offset) {
    const days = offset < 0 ? plan.dias.slice().reverse() : plan.dias;
    const next = days.find(d => offset < 0 ? d.data < selectedDay : d.data > selectedDay);
    if (next) showStoryDay(next.data);
  }
  document.querySelector('#previous-story-day').addEventListener('click', () => changeDay(-1));
  document.querySelector('#next-story-day').addEventListener('click', () => changeDay(1));

  function publicationText(p) {
    if(isPendingReel(p))return date(p.data)+' · '+p.hora+' · '+p.titulo+'\nReserva a produzir\n\n'+reelPendingNote;
    return date(p.data) + ' · ' + p.hora + ' · ' + p.titulo + '\n' + publicationStatus(p) + '\n\nObjetivo: ' + p.objetivo + '\n\n' + p.roteiro.map(s => s.etapa + ': ' + s.cena + '\n' + s.orientacao+(s.texto_tela?'\nTexto na tela: '+s.texto_tela:'')+(s.narracao?'\nLocução sugerida: '+s.narracao:'')).join('\n\n') + '\n\nLegenda sugerida:\n' + p.legenda;
  }
  function dayText(d) {return date(d.data) + ' · ' + d.dia + '\n\n' + d.stories.map(s => s.horario + ' · ' + s.fase + '\n' + (isPendingReelStory(s)?reelPendingNote:storyText(s) + '\nVisual: ' + s.visual + '\nInteração: ' + s.interacao)).join('\n\n');}
  async function copy(text, button, label='Texto copiado') {document.querySelector('#toast').textContent = label+'.';await copyCaption(text, button);if(button.classList.contains('done'))button.textContent=label;}
  document.querySelector('#copy-story-day').addEventListener('click', e => copy(dayText(dayMap[selectedDay]), e.currentTarget));

  window.openPublication = function(id) {
    const p = pubMap[id];if (!p) return;
    document.querySelectorAll('video').forEach(v => v.pause());
    document.querySelector('#modal-meta').textContent = p.id + ' · ' + date(p.data) + ' · ' + p.dia + ' · 19h';
    document.querySelector('#modal-title').textContent = p.titulo;
    if(isPendingReel(p)){
      const d=dayMap[p.data];
      document.querySelector('#modal-body').innerHTML='<div class="plan-summary"><div class="publication-controls">'+statusBadge(p)+productionBadge(p)+schedulingControl(p.id)+'</div><div class="production-media">'+productionCover(true,true)+'</div><h3>Reel · tema a definir</h3><p class="plan-objective">'+safe(p.observacao_producao||reelPendingNote)+'</p><p class="note">Reserva mantida para '+date(p.data)+' às '+safe(p.hora)+'.</p></div><section class="plan-stories"><h3>Stories de '+date(p.data)+'</h3><div class="story-grid'+(d?.pares_de_produtos || isPairedDay(d) ? ' paired-stories' : '')+'">'+d.stories.map(s=>storyCard(s,true)).join('')+'</div></section>';
      if(!modal.open)modal.showModal();modal.scrollTop=0;return;
    }
    const video = videoMap[p.video_id];
    const productReferences='<div class="plan-references">'+p.referencias.map(id=>'<button class="open-photo" data-post="'+id+'" aria-label="Ver fotos de '+safe(postMap[id].produto)+'">'+(postMap[id].imagem_pendente?missingMedia(postMap[id].imagem_pendente):'<img src="'+relative(postMap[id].arquivo)+'" alt="'+safe(postMap[id].produto)+'">')+'</button>').join('')+'</div>';
    const references = video ? '<video class="plan-video" controls playsinline preload="metadata" poster="' + relative(video.poster) + '"><source src="' + relative(video.arquivo) + '" type="video/mp4"></video>' : p.tipo==='reel'&&p.status==='a_produzir'?'<div class="production-media">'+productionCover(true)+'</div><details class="production-references"><summary>Ver produtos de referência ('+p.referencias.length+')</summary>'+productReferences+'</details>':productReferences;
    const d = dayMap[p.data];
    document.querySelector('#modal-body').innerHTML = '<div class="plan-summary"><div class="publication-controls">'+statusBadge(p)+productionBadge(p)+schedulingControl(p.id)+'</div><p class="plan-objective">' + safe(p.objetivo) + '</p><span class="small-label">' + (p.status === 'pronto' ? 'Material de referência' : 'Referências para produzir') + '</span>' + references + (video ? '<div class="actions"><a class="download" href="'+safe(relative(video.arquivo))+'" download>Baixar Reel ↗</a></div>' : p.post_id ? '<div class="actions"><button class="copy" data-post="' + p.post_id + '">Ver fotos da publicação</button></div>' : '') + '<div class="plan-caption"><h3>Legenda sugerida</h3><div class="caption-copy">' + safe(p.legenda) + '</div><div class="actions"><button class="copy" data-copy-pub-caption="' + p.id + '">Copiar legenda</button></div></div></div><div class="plan-script"><span class="small-label">' + safe(p.formato) + ' · 19h</span><h3>Roteiro da publicação</h3><ol>' + p.roteiro.map(s => '<li><strong>' + safe(s.etapa) + '</strong><p>' + safe(s.cena) + '</p><small>' + safe(s.orientacao) + '</small>'+(s.texto_tela?'<div class="reel-copy"><span>Texto na tela</span><p>'+safe(s.texto_tela)+'</p></div>':'')+(s.narracao?'<div class="reel-copy narration"><span>Locução sugerida</span><p>'+safe(s.narracao)+'</p></div>':'')).join('') + '</ol><button class="copy" data-copy-plan="' + p.id + '">Copiar roteiro</button></div><section class="plan-stories"><h3>Stories de ' + date(p.data) + '</h3><div class="story-grid'+(d?.pares_de_produtos || isPairedDay(d) ? ' paired-stories' : '')+'">' + d.stories.map(s => storyCard(s, true)).join('') + '</div></section>';
    if (!modal.open) modal.showModal();modal.scrollTop = 0;
  };
  modal.addEventListener('close', () => modal.querySelectorAll('video').forEach(v => v.pause()));
  document.addEventListener('input',e=>{const editor=e.target.closest('[data-story-editor]');if(editor)setDraft(editor.dataset.storyEditor,'text',editor.value);});
  document.addEventListener('change',e=>{const angle=e.target.closest('[data-story-angle]');if(angle)setDraft(angle.dataset.storyAngle,'angle',angle.value);const checkbox=e.target.closest('[data-scheduled]');if(checkbox)setScheduled(checkbox.dataset.scheduled,checkbox.checked);});
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-plan]');if (trigger) openPublication(trigger.dataset.plan);
    const story = e.target.closest('[data-copy-story]');if(story)copy(storyText(storyMap[story.dataset.copyStory]),story);
    const prompt=e.target.closest('[data-generate-prompt]');if(prompt)copy(buildStoryPrompt(prompt.dataset.generatePrompt),prompt,'Prompt copiado');
    const reset=e.target.closest('[data-reset-story]');if(reset)setDraft(reset.dataset.resetStory,'text',storyMap[reset.dataset.resetStory].texto);
    const script = e.target.closest('[data-copy-plan]');if (script&&!isPendingReel(pubMap[script.dataset.copyPlan])) copy(publicationText(pubMap[script.dataset.copyPlan]), script);
    const caption = e.target.closest('[data-copy-pub-caption]');if (caption&&pubMap[caption.dataset.copyPubCaption]?.legenda?.trim()) copy(pubMap[caption.dataset.copyPubCaption].legenda, caption);
  });
  const requestedTab = location.hash.slice(1);
  if (['feed','calendario','stories','videos','legendas'].includes(requestedTab)) showTab(requestedTab);
  function refreshOnMinute() {
    syncScheduled();
    window.setTimeout(refreshOnMinute, 60_000-Date.now()%60_000);
  }
  refreshOnMinute();
  window.addEventListener('focus', syncScheduled);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncScheduled();
  });
})();
