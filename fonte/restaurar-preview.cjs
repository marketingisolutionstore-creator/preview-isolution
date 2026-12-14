const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const feedCaption = require('./legenda-feed.cjs');
const { applyPromotionReels, renderPromotionReels, renderPublicationDownload } = require('./reels-natal.cjs');

const root = path.dirname(__dirname);
const mirror = 'Netlify-publicado-2026-11-24';
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const write = (file, data) => fs.writeFileSync(path.join(root, file), data);
const fileExists = file => fs.existsSync(path.join(root, file));
const planFile = JSON.parse(read('agenda-natal.json')).datas;
const endOfMonth = JSON.parse(read('fonte/agenda-fim-de-dezembro.json'));
const christmasStoryAgenda = JSON.parse(read('fonte/agenda-stories-natal.json'));
const readyStoryPairs = new Map(fs.readdirSync(path.join(root, 'fonte')).flatMap(file => {
  const date = /^stories-produtos-(\d{4}-\d{2}-\d{2})\.json$/.exec(file)?.[1];
  if (!date) return [];
  return JSON.parse(read('fonte/' + file)).map(pair => [`${date}/${pair.product}`, pair]);
}));
const holidayProductReferences = new Map(JSON.parse(read('fonte/lote-produtos.json')).map(product => [product.id, product]));
const context = { window: {} };
vm.runInNewContext(read('dados.js'), context, { filename: 'dados.js' });
const agenda = context.window.agendaNatal;
const storeWhatsApp = Object.values(agenda).flatMap(day => day.stories).find(story => story.sticker)?.sticker;
const data = JSON.parse(read(mirror + '/textos/conteudo.json'));
const layout = read(mirror + '/preview/index.html');
const plan = data.planejamento;
const first = '2026-12-07';
const last = '2026-12-25';
const isChristmas = date => first <= date && date <= last;
const media = relative => '../' + relative;
const weekdays = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' });
const weekDay = iso => weekdays.format(new Date(iso + 'T12:00:00Z')).replace(/^./, letter => letter.toUpperCase());
const postIds = new Set([
  ...Object.values(planFile).map(entry => entry.id),
  ...Object.values(endOfMonth).flatMap(entry => entry.feed ? [entry.feed] : [])
]);
const archivePosts = new Map(data.posts.map(post => [post.id, post]));
const products = new Map(
  fs.readdirSync(path.join(root, 'fonte')).filter(file => /^produtos-.*\.json$/.test(file))
    .flatMap(file => JSON.parse(read('fonte/' + file)))
    .map(product => [product.id, product])
);
const newPosts = [];
const newDays = [];
const newPublications = [];
const replacedPublications = new Set();

function postStory(date, item, index, offer, status, post) {
  return {
    id: item.id || date + '-NATAL-S' + (index + 1),
    horario: item.time || 'Horário não confirmado',
    fase: item.phase || (offer ? 'Promoção de Natal' : 'Produto'),
    tipo: 'produto',
    tema_produto: item.subject || item.title,
    texto: item.note ? item.title + '\n' + item.note : item.title,
    visual: item.source || 'Arte recuperada da versão publicada.',
    interacao: item.interaction,
    status_producao: status || (item.art ? 'pronto' : 'a_produzir'),
    arte_final: item.art ? media(item.art) : undefined,
    post_id: post,
    link_sticker: item.sticker,
    promocao_natal: offer
  };
}

function technicalSheet(product) {
  return {
    origem: product.specSource || 'Referências do produto',
    informacoes_confirmadas: product.specs,
    condicoes: [],
    referencias_embalagem: (product.packaging || []).map(media)
  };
}

function buildProductStoryPair(date, product, frames, pairNumber, whatsapp, { mainPost = false } = {}) {
  if (frames.length !== 2) throw Error(`Par de Stories incompleto para ${product.id} em ${date}.`);
  const cta = 'Toque no link e fale com a gente no WhatsApp.';
  return frames.map((frame, index) => {
    const { title, note, time, art, reference } = frame;
    if (!time || (art && !fileExists(art)) || !reference || !fileExists(reference)) {
      throw Error(`Horário, arte ou referência inválida para ${product.id} em ${date}.`);
    }
    const position = (pairNumber - 1) * 2 + index + 1;
    const link = index === 1 ? new URL(whatsapp) : null;
    if (link) link.searchParams.set('text', `Olá! Vim pelos Stories da iSolution e quero saber mais sobre ${product.title}.`);
    const subject = mainPost ? 'Post do dia · ' + product.title : product.title;
    const visual = frame.source || (art ? 'Arte pronta para esta publicação.' : 'Use a referência para reproduzir o produto em uma imagem inédita.');
    return {
      ...postStory(date, {
        id: `${date}-PRODUTO-S${position}`,
        title,
        note: [note, link && (frame.cta || cta)].filter(Boolean).join('\n'),
        phase: link ? 'Produto · WhatsApp' : 'Produto · Apresentação',
        subject,
        source: visual,
        interaction: link ? 'Adicionar o sticker de link com o WhatsApp do produto. Texto do sticker: Fale com a gente.' : (mainPost ? 'Apresentar o produto do post do dia.' : 'Apresentar o produto.'),
        time,
        art,
        sticker: link?.href
      }, position - 1, false, undefined, product.id),
      par_produto: pairNumber,
      status_publicacao: 'planejado',
      acompanha_feed: mainPost,
      legenda: product.caption,
      referencia: media(reference),
      referencias_visuais: [{ arquivo: media(reference), descricao: 'Referência visual do produto' }],
      ficha_tecnica: technicalSheet(product)
    };
  });
}

function complementaryFrames(date, product, pairIndex) {
  const productionDate = date === '2026-12-10' && product.id === 'P35' ? '2026-12-09' : date;
  const pair = readyStoryPairs.get(`${productionDate}/${product.id}`);
  const references = holidayProductReferences.get(product.id);
  const hours = pairIndex === 0 ? ['11:00', '11:15'] : ['15:00', '15:15'];
  return (pair ? pair.stories : product.stories).map((story, index) => ({
    ...story,
    time: date === '2026-12-09' ? story.time : hours[index],
    art: pair ? story.art : undefined,
    reference: pair ? story.photo : references?.frames[index]?.source || story.art || product.feed
  }));
}

function feedProductFrames(date, day, product) {
  const hours = ['19:00', '19:15'];
  const pair = readyStoryPairs.get(`${date}/${product.id}`);
  if (pair) {
    return pair.stories.map((story, index) => ({ ...story, time: hours[index], reference: story.photo }));
  }
  if (date === '2026-12-22') {
    return [
      { title: 'Fones Redmi azuis · Veja o estojo de perto', note: 'A tampa transparente deixa os fones à vista quando guardados.' },
      { title: 'Leve seus Redmi no estojo', note: 'Conheça o acabamento azul brilhante e tire suas dúvidas com a iSolution.' }
    ].map((story, index) => ({ ...story, time: hours[index], reference: day.productStories[index]?.art || day.feed.art }));
  }

  const references = holidayProductReferences.get(product.id);
  return (product.stories || day.productStories).map((story, index) => ({
    ...story,
    time: story.time || hours[index],
    reference: references?.frames[index]?.source || story.art || product.feed
  }));
}

for (const [date, day] of Object.entries(agenda)) {
  const id = planFile[date].id;
  const product = products.get(id);
  const original = archivePosts.get(id);
  const oldDay = plan.dias.find(day => day.data === date);
  if (!oldDay) throw Error('Data ausente no planejamento ' + date);
  const artwork = product?.feed || day.feed.art;
  if (!artwork || !fileExists(artwork)) throw Error('Arte de feed ausente em ' + date);
  const caption = product?.caption || day.feed.caption || [
    day.feed.title + '.',
    ...(day.feed.specs || []),
    'Fale com a @isolution para saber mais.'
  ].join('\n\n');
  const post = {
    id, semana: oldDay.semana, dia: weekDay(date), produto: product?.title || day.feed.title,
    formato: 'Foto única', categoria: day.offer ? 'promoção' : original?.categoria || 'acessórios',
    arquivo: media(artwork), legenda: caption, data: date, hora: day.feed.time || '19:00',
    publicacao_confirmada: Boolean(day.published),
    ficha_tecnica: {
      origem: 'Referências de produto e planejamento da iSolution',
      condicoes: [], referencias_embalagem: [],
      ...original?.ficha_tecnica,
      informacoes_confirmadas: product?.specs || day.feed.specs || []
    }
  };
  newPosts.push(post);
  const stories = day.stories.map((story, index) => postStory(
    date, story, index,
    /de desconto na capa TechMoove/.test(story.title),
    date === '2026-12-08' ? 'publicado' : undefined, id
  ));
  if (day.offer) stories.forEach(story => { story.acompanha_feed = true; });
  const newDay = { data: date, dia: post.dia, semana: post.semana, publicacao: id, stories, observacao: day.notes };
  const additionalProducts = christmasStoryAgenda[date];
  if (!day.published && additionalProducts) {
    if (additionalProducts.length !== 2 || new Set(additionalProducts).size !== 2 || additionalProducts.includes(id)) {
      throw Error('Defina dois produtos complementares distintos para ' + date + '.');
    }
    const whatsapp = day.stories.find(story => story.sticker)?.sticker;
    if (!whatsapp) throw Error('Link-base de WhatsApp ausente em ' + date + '.');
    for (const [index, productId] of additionalProducts.entries()) {
      const item = products.get(productId);
      if (!item) throw Error(`Produto complementar ${productId} ausente em ${date}.`);
      stories.push(...buildProductStoryPair(date, item, complementaryFrames(date, item, index), index + 1, whatsapp));
    }
    if (!day.offer) {
      const item = product || { id, title: post.produto, specs: post.ficha_tecnica.informacoes_confirmadas, caption: post.legenda };
      stories.push(...buildProductStoryPair(date, item, feedProductFrames(date, day, item), 3, whatsapp, { mainPost: true }));
    }
    stories.sort((a, b) => a.horario.localeCompare(b.horario));
    stories.forEach((story, index) => { story.ordem_no_dia = index + 1; });
    newDay.pares_de_produtos = day.offer ? 2 : 3;
    newDay.observacao = day.offer
      ? '6 Stories. Dois acompanham a promoção do feed e quatro apresentam dois produtos.'
      : '7 Stories. Um apresenta a promoção de Natal e seis apresentam três produtos, incluindo o par do produto do feed.';
  }
  newDays.push(newDay);
  newPublications.push({
    id, data: date, hora: post.hora, dia: post.dia, semana: post.semana, tipo: 'feed',
    formato: 'Foto única', titulo: post.produto, titulo_curto: post.produto, categoria: post.categoria,
    status: 'pronto', publicacao_confirmada: post.publicacao_confirmada, post_id: id,
    referencias: [id], capa: post.arquivo, objetivo: (post.ficha_tecnica.informacoes_confirmadas || []).join(' '),
    roteiro: [{ etapa: 'Arte do feed', cena: post.produto, orientacao: day.feed.source }],
    legenda: caption
  });
}

for (const [date, entry] of Object.entries(endOfMonth)) {
  const oldDay = plan.dias.find(day => day.data === date);
  const scheduled = plan.publicacoes.find(publication => publication.id === oldDay?.publicacao);
  if (!scheduled || scheduled.tipo !== (entry.feed ? 'feed' : 'reel')) throw Error('Formato inesperado em ' + date);
  const pairs = entry.stories.map(id => products.get(id));
  const feed = entry.feed ? products.get(entry.feed) : null;
  const stories = [];

  for (const [index, product] of pairs.entries()) {
    const mainPost = product.id === entry.feed;
    const hours = mainPost ? ['19:00', '19:15'] : index ? ['15:00', '15:15'] : ['11:00', '11:15'];
    const frames = product.stories.map((story, i) => ({ ...story, time: hours[i], reference: story.art }));
    stories.push(...buildProductStoryPair(date, product, frames, mainPost ? 3 : index + 1, storeWhatsApp, { mainPost }));
  }

  for (const [index, id] of (entry.complementares || []).entries()) {
    const item = products.get(id);
    stories.push(...buildProductStoryPair(date, item, complementaryFrames(date, item, index), index + 1, storeWhatsApp));
  }

  if (feed) {
    const link = new URL(storeWhatsApp);
    link.searchParams.set('text', 'Olá! Vim pelos Stories e gostaria de conhecer os acessórios da iSolution.');
    stories.push({ ...postStory(date, {
      id: `${date}-ATENDIMENTO-S5`, title: 'Precisa de ajuda para escolher?', phase: 'Atendimento',
      note: 'Conte qual é o seu aparelho. A gente ajuda você a encontrar um acessório compatível.',
      interaction: 'Adicionar o sticker de link para o atendimento no WhatsApp.',
      source: 'Composição da iSolution com o produto do dia como referência de estilo.',
      time: '17:30', sticker: link.href
    }, 4, false, undefined, feed.id), referencia: media(feed.feed) });
  }

  if (feed) {
    if (!fileExists(feed.feed)) throw Error('Arte de feed ausente em ' + date);
    const post = {
      id: feed.id, semana: oldDay.semana, dia: oldDay.dia, produto: feed.title,
      formato: 'Foto única', categoria: 'acessórios', arquivo: media(feed.feed), legenda: feed.caption,
      data: date, hora: scheduled.hora, publicacao_confirmada: false, ficha_tecnica: technicalSheet(feed)
    };
    newPosts.push(post);
    newPublications.push({
      ...scheduled, id: post.id, titulo: post.produto, titulo_curto: post.produto, formato: post.formato,
      categoria: post.categoria, status: 'pronto', publicacao_confirmada: false, post_id: post.id,
      referencias: [post.id], capa: post.arquivo, legenda: post.legenda, objetivo: feed.specs.join(' '),
      roteiro: [{ etapa: 'Arte do feed', cena: post.produto, orientacao: 'Usar a arte e a legenda prontas.' }]
    });
    replacedPublications.add(scheduled.id);
  }

  const reserves = oldDay.stories.filter(story => story.tipo === 'reel');
  stories.sort((a, b) => a.horario.localeCompare(b.horario));
  if (feed) stories.forEach((story, index) => { story.ordem_no_dia = index + 1; });
  const day = { data: date, dia: oldDay.dia, semana: oldDay.semana, publicacao: feed?.id || scheduled.id,
    stories: [...stories, ...reserves.map(story => ({ ...story, excluir_download: true }))],
    observacao: feed ? '7 Stories. Três duplas de produto, incluindo a do feed, e um Story de atendimento.' : 'Stories de produto prontos. O Reel e as duas chamadas aguardam referência.'
  };
  if (feed) day.pares_de_produtos = 3;
  if (reserves.length) {
    day.artes_previstas_nesta_entrega = stories.length;
    day.reservas_nao_produzir = reserves.length;
  }
  newDays.push(day);
}

const outsideDays = plan.dias.filter(day => !isChristmas(day.data) && !Object.hasOwn(endOfMonth, day.data));
plan.dias = [...outsideDays, ...newDays].sort((a, b) => a.data.localeCompare(b.data));
plan.publicacoes = [...plan.publicacoes.filter(pub => !isChristmas(pub.data) && !postIds.has(pub.id) && !replacedPublications.has(pub.id)), ...newPublications]
  .sort((a, b) => a.data.localeCompare(b.data));
const activePubIds = new Set(plan.publicacoes.map(pub => pub.id));
data.calendario = data.calendario.map(week => ({
  ...week,
  publicacoes: [
    ...week.publicacoes.filter(id => activePubIds.has(id) && !postIds.has(id)),
    ...newPublications.filter(pub => pub.semana === week.semana).map(pub => pub.id)
  ].sort((a, b) => plan.publicacoes.find(pub => pub.id === a).data.localeCompare(plan.publicacoes.find(pub => pub.id === b).data))
}));
data.posts = [
  ...data.posts.filter(post => !postIds.has(post.id)).map(post => isChristmas(post.data)
    ? { ...post, ativo: false }
    : post),
  ...newPosts
].sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999'));
plan.resumo = { ...plan.resumo, dias: plan.dias.length, stories: plan.dias.reduce((sum, day) => sum + day.stories.length, 0) };
data.sincronizacao_continuidade = { ...data.sincronizacao_continuidade, status: 'concluida' };
data.meta = { ...data.meta, data_revisao: '2026-12-09', escopo: 'Planejamento recuperado em novembro, campanha TechMoove e roteiro de dezembro.' };
data.produtos_em_fila = [...products.values()].filter(product => !postIds.has(product.id));
for (const post of data.posts) post.legenda = feedCaption(post.legenda);
for (const publication of plan.publicacoes) {
  if (publication.tipo === 'feed') publication.legenda = feedCaption(publication.legenda);
}
for (const product of data.produtos_em_fila) product.caption = feedCaption(product.caption);
applyPromotionReels(data, agenda);
const archiveDays = newDays.map(day => day.data).filter(date => fileExists('pacotes/stories-' + date + '.zip'));
data.recursos_stories = { ...data.recursos_stories, dias_com_pacote_local: archiveDays };
const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');
const rule = 'Na campanha de Natal, o feed alterna promoção TechMoove e produto. De 9 a 25/12, cada dia de promoção no feed tem 6 Stories: 2 da promoção e 4 de produtos. Cada dia de produto no feed tem 7 Stories: 1 da promoção e 6 de produtos, com 2 deles sobre o produto do feed. O segundo Story de cada par tem chamada para o WhatsApp.';
const feedStatusMarkup = "const feedStatus=p=>p.publicacao_confirmada===true?'Publicado':p.publicacao_confirmada===false?'Ainda não publicado':'';\n";
const html = layout
  .replace('<head>', '<head><base href="' + mirror + '/preview/">')
  .replace('</head>', '<link rel="stylesheet" href="../../fonte/ordem-grade.css"></head>')
  .replace(/const DATA=.*?(?=;?\r?\nconst\s)/, 'const DATA=' + safeJson + ';')
  .replace('</style>', '.photo-tile{position:relative}.feed-status{position:absolute;bottom:6px;left:6px;right:6px;padding:4px 6px;border-radius:4px;background:#171310;color:#fff;text-align:center;font-size:.7rem;pointer-events:none}</style>')
  .replace("document.querySelector('#feed-grid').innerHTML=[...posts].reverse().map", feedStatusMarkup + "document.querySelector('#feed-grid').innerHTML=posts.map")
  .replace("aria-label=\"Abrir '+esc(p.produto)", "aria-label=\"Abrir '+esc(p.produto)+(feedStatus(p)?' · '+feedStatus(p):'')")
  .replace("'+photoMarkup(p)+(photosOf(p).length", "'+photoMarkup(p)+(feedStatus(p)?'<span class=\"feed-status\">'+feedStatus(p)+'</span>':'')+(photosOf(p).length")
  .replace("scheduled(p)+' · '+esc(day(p))", "scheduled(p)+' · '+esc(day(p))+(feedStatus(p)?' · '+feedStatus(p):'')")
  .replace("scheduled(p)+' · '+p.dia;", "scheduled(p)+' · '+p.dia+(feedStatus(p)?' · '+feedStatus(p):'');")
  .replace(/<p>24 produtos de referência,[\s\S]*?<\/p>/, '<p>' + rule + '</p>')
  .replace('14 semanas de produtos.', 'Preview do feed.')
  .replace(/<p>24 publicações · 37 fotos · 10 carrosséis<br>Prévia aproximada com miniaturas 3:4<\/p>/, '<p>Campanha de Natal e publicações recuperadas.</p>')
  .replace(/<p class="note">03\/11\/2026 a 02\/02\/2027[\s\S]*?<\/p>/, '<p class="note">' + rule + ' Publicações às 19h, no horário de Brasília.</p>')
  .replace(/<div class="plan-metrics">[\s\S]*?<\/div>/, '<div class="plan-metrics"><span><strong>' + plan.publicacoes.filter(pub => pub.tipo === 'feed').length + '</strong> posts de feed</span><span><strong>' + plan.publicacoes.filter(pub => pub.tipo === 'reel').length + '</strong> Reels</span><span><strong>' + plan.resumo.stories + '</strong> Stories</span></div>')
  .replace('href="../textos/roteiro.md">Baixar roteiro completo', 'href="../../fonte/roteiro-restaurado.md">Baixar roteiro de dezembro')
  .replace('src="planejamento.js"', 'src="../../fonte/planejamento-restaurado.js"')
  .replace('src="preview-downloads.js"', 'src="../../fonte/downloads-restaurados.js"')
  .replace(/<button data-tab="(?:black-friday|ofertas-horizontais)">[^<]*<\/button>/g, '')
  .replace(/<section class="panel" id="(?:black-friday|ofertas-horizontais)"><\/section>/g, '')
  .replace(/<link rel="stylesheet" href="(?:black-friday|ofertas-horizontais)\.css">/g, '')
  .replace(/<script src="(?:\.\.\/black-friday\/data|black-friday-ui|ofertas-horizontais)\.js"><\/script>/g, '')
  .replace(/<script async src="\/.netlify\/scripts\/hud[^>]*><\/script>/, '')
  .replace('</body>', '<script src="../../fonte/ordem-grade.js"></script><script src="../../fonte/fila-produtos.js"></script></body>');
if (!html.includes('const DATA=' + safeJson + ';')) throw Error('Não foi possível substituir o planejamento.');
const planner = read(mirror + '/preview/planejamento.js')
  .replace("'Publicação confirmada · 15/11'", "'Publicado em ' + shortDate(p.data) : p.publicacao_confirmada === false && p.status === 'pronto' ? 'Ainda não publicado'")
  .replace("const storyNumber = s => Number(", "const storyNumber = s => s.ordem_no_dia || Number(")
  .replace("const isPairedDay = day => Boolean(day &&", "const isPairedDay = day => Boolean(day && !(day.data >= '2026-12-07' && day.data <= '2026-12-25') &&")
  .replace("(isPairedDay(d)?' paired-stories':'')", "(isPairedDay(d) || d.stories.some(story => story.promocao_natal) ? ' paired-stories' : '')")
  .replaceAll("(isPairedDay(d)?' paired-stories':'')", "(d?.pares_de_produtos || isPairedDay(d) ? ' paired-stories' : '')")
  .replace("const pairNumber=isPairedDay(day)?Math.floor(day.stories.findIndex(story=>story.id===s.id)/2)+1:null;", "const pairNumber=s.par_produto ?? (isPairedDay(day)?Math.floor(day.stories.findIndex(story=>story.id===s.id)/2)+1:null);")
  .replace("const distribution=isPairedDay(d)?", "const distribution=d.pares_de_produtos ? d.stories.filter(story=>story.par_produto).length+' Stories de produto em '+d.pares_de_produtos+' pares'+(d.data <= '2026-12-25' ? ' · '+d.stories.filter(story=>story.promocao_natal).length+' de Natal' : ' · 1 de atendimento') : isPairedDay(d)?")
  .replace(/  const storyPublicationGuide = .*?;\r?\n/, '  const storyPublicationGuide = ' + JSON.stringify(rule) + ';\n')
  .replace("Rotina padrão a partir de '+date(routineStart)+': seis Stories por dia, organizados em três pares. Variedade de produtos com dois Stories para cada um.<br>No Esquenta Black: um par da campanha; os demais pares apresentam produtos e acompanham a publicação do dia.<br>", '')
  .replace(/  const storyExceptionNote = .*?;\r?\n/, '')
  .replace("+(storyExceptionNote?'<p class=\"story-exception-note\">'+safe(storyExceptionNote)+'</p>':'')", '')
  .replace(/^  const (?:blackCampaign|campaignDays) = .*?;\r?\n/gm, '')
  .replace(/^  function campaignBanner\(\) \{[\s\S]*?^  \}\r?\n\r?\n/gm, '')
  .replace('+campaignBanner()', '')
  .replace(/^    (?:document\.querySelectorAll\('\[data-campaign-date\]'\)|const campaignDate=).*?\r?\n/gm, '')
  .replace(",'black-friday'", '')
  .replace("Baixar PNG ↗</a>", "Baixar arte ↗</a>")
  .replace("(p?'Produto: '+(s.tema_produto||p.produto)+'.':'Tema do Reel:", "(s.tipo==='produto'?'Produto: '+(s.tema_produto||p?.produto||'produto da iSolution')+'.':'Tema do Reel:")
  .replace(" + (s.flexivel ?", " + (s.link_sticker ? '<div class=\"actions\"><a class=\"download\" href=\"'+safe(s.link_sticker)+'\" target=\"_blank\" rel=\"noopener\">Link do sticker de WhatsApp ↗</a></div>' : '') + (s.flexivel ?")
  .replace('href="../textos/stories-por-dia.md">Baixar todos os roteiros de Stories', 'href="../../fonte/roteiro-restaurado.md">Baixar roteiro de dezembro')
  .replace(/\(p \? '<p>Publicação às 19h: /, "(p ? '<p>'+ (p.publicacao_confirmada ? 'Publicado no feed' : 'Publicação às 19h') + ' · ");
const december = plan.publicacoes.filter(pub => pub.data.startsWith('2026-12-'));
const publications = new Map(december.map(pub => [pub.id, pub]));
const formatDate = date => date.slice(8) + '/12';
const publicationStatus = pub => pub.publicacao_confirmada ? 'Publicado' : pub.data < first ? 'Sem confirmação' : pub.tipo === 'reel' && pub.status !== 'pronto' ? 'Aguardando referência' : 'Planejado';
const guide = ['| Dia | Horário | Formato | Pauta | Situação |', '| --- | --- | --- | --- | --- |',
  ...december.map(pub => `| ${formatDate(pub.data)} | ${pub.hora} | ${pub.tipo === 'reel' ? 'Reel' : 'Feed'} | ${pub.titulo} | ${publicationStatus(pub)} |`)
].join('\n');
const script = ['# Roteiro de postagens · Dezembro de 2026', rule,
  'Horários de Brasília. Depois do Natal, dias de feed de produto têm três duplas de produto e um Story de atendimento. Os Reels continuam em dias reservados.',
  '## Agenda do mês', guide, '## Legendas e Stories de 7 a 31/12', ...newDays.flatMap(day => {
    const publication = publications.get(day.publicacao);
    const stories = day.stories.map(story => story.excluir_download
      ? `- ${story.horario} · Reserva de chamada do Reel · aguardando referência.`
      : `- ${story.horario} · ${story.fase}${story.acompanha_feed ? ' · Post do dia' : ''} · ${story.texto.replaceAll('\n', ' ')}${story.status_producao === 'a_produzir' ? ' (Arte a produzir.)' : ''}`);
    return [`### ${formatDate(day.data)} · ${publication.titulo}`,
      `${publication.hora} · ${publication.tipo === 'reel' ? 'Reel' : 'Feed'} · ${publicationStatus(publication)}`,
      ...((publication.tipo === 'feed' || publication.video_id) && publication.legenda ? [publication.legenda] : []), stories.join('\n')];
  })].join('\n\n') + '\n';
const downloads = read(mirror + '/preview/preview-downloads.js').replace(
  'const dayArchive = value => localArchive(prepared.dias?.[value]);',
  "const dayArchive = value => /^2026-12-\\d{2}$/.test(value) && DATA.recursos_stories?.dias_com_pacote_local?.includes(value) ? '../../pacotes/stories-' + value + '.zip' : localArchive(prepared.dias?.[value]);"
).replace("story.adiado_usuario === true && story.status_producao", "story.status_producao")
  .replace("if (complete(day)) return true;", "if (complete(day) || (day?.pares_de_produtos && artStories(day).length)) return true;")
  .replace("if (day?.reservas_nao_produzir && downloadable(day))", "if (day?.pares_de_produtos && count < day.stories.length && downloadable(day) && (!isFile || dayArchive(date))) note.textContent = 'O ZIP contém as ' + count + ' artes prontas. As outras ' + (day.stories.length - count) + ' estão no roteiro e aguardam produção.';\n    if (day?.reservas_nao_produzir && downloadable(day))");
if (!fileExists('index-simples.html')) fs.copyFileSync(path.join(root, 'index.html'), path.join(root, 'index-simples.html'), fs.constants.COPYFILE_EXCL);
write('fonte/planejamento-restaurado.js', renderPublicationDownload(planner));
write('fonte/downloads-restaurados.js', downloads);
write('fonte/roteiro-restaurado.md', script);
write('index.html', renderPromotionReels(html, data));
console.log('Roteiro de dezembro com ' + december.length + ' datas e ' + data.produtos_em_fila.length + ' produtos em fila para o feed.');
