// A edição final deste fim de semana substitui os textos e as reservas do roteiro.
module.exports = function aplicarFimDeSemana(data, agenda) {
  const plan = data.planejamento;
  for (const date of ['2026-12-25', '2026-12-26', '2026-12-27']) {
    const day = plan.dias.find(d => d.data === date);
    const pub = plan.publicacoes.find(p => p.id === day.publicacao);
    const edition = agenda[date], feed = edition.feed;
    const { id, hora, dia, semana } = pub;
    const clip = feed.reel;
    let post = data.posts.find(p => p.id === id);
    if (!post) {
      post = {id, data:date, dia, semana, hora, publicacao_confirmada:false};
      const after = data.posts.findIndex(p => p.data > date);
      data.posts.splice(after < 0 ? data.posts.length : after, 0, post);
    }
    const formato = clip ? 'Reel' : 'Foto única';
    const arquivo = '../' + feed.art;
    const legenda = feed.caption, categoria = feed.category;
    const ficha = post.ficha_tecnica || {condicoes:[], referencias_embalagem:[]};
    Object.assign(post, {
      produto:feed.title, arquivo, legenda, formato, categoria,
      ficha_tecnica:{...ficha, origem:feed.source, informacoes_confirmadas:feed.specs}
    });
    Object.assign(pub, {
      titulo:feed.title, titulo_curto:feed.title, legenda, formato, categoria,
      capa:arquivo, post_id:id, objetivo:feed.specs.join(' '), status:'pronto',
      publicacao_confirmada:post.publicacao_confirmada, referencias:clip ? [] : [id],
      roteiro:feed.roteiro || [{etapa:'Arte do feed', cena:feed.title, orientacao:feed.source}]
    });
    if (clip) {
      const videoId = id + '-REEL';
      post.video_id = pub.video_id = videoId;
      pub.tipo = 'reel';
      delete pub.tema_a_definir;
      delete pub.observacao_producao;
      data.videos = data.videos.filter(v => v.id !== videoId);
      data.videos.push({id:videoId, titulo:feed.title, arquivo:'../'+clip.video,
        poster:arquivo, formato, duracao_segundos:clip.duration, largura:clip.width,
        altura:clip.height, data_publicacao:date, hora, publicacao_id:id});
      day.artes_previstas_nesta_entrega = day.stories.length;
      day.reservas_nao_produzir = 0;
    }
    day.observacao = edition.notes;
    const approved = [...edition.stories, ...edition.productStories];
    if (day.stories.length !== approved.length) throw Error('Quantidade de Stories em '+date);
    day.stories.forEach((story, i) => {
      const a = approved.find(item => item.time === story.horario);
      if (!a || !a.art || a.sticker !== story.link_sticker) throw Error('Confira o Story '+story.id);
      story.ordem_no_dia = i+1;
      story.arte_final = '../'+a.art;
      story.status_producao = 'pronto';
      story.texto = [a.title,a.note].filter(Boolean).join('\n');
      if (story.promocao_natal) {
        story.acompanha_feed = false;
        story.referencia = story.arte_final;
        story.referencias_visuais = [{arquivo:story.arte_final,descricao:'Promoção de Natal · TechMoove'}];
        return;
      }
      story.visual = 'Arte pronta para esta publicação.';
      story.interacao = a.interaction;
      story.referencia = '../'+a.photo;
      story.referencias_visuais = [
        {arquivo:story.referencia,descricao:'Foto usada na composição'},
        {arquivo:'../'+a.original,descricao:'Referência do produto',tipo:'referencia_primaria_produto_real'}
      ];
      if (story.tipo === 'reel') {
        delete story.excluir_download;
        delete story.observacao_producao;
        story.estilo_visual = 'chamada_reel';
        story.tema_reel = feed.title;
        story.frame_segundos = a.frame;
      }
      if (story.acompanha_feed || story.post_id === 'P21') story.legenda = legenda;
    });
  }
  const count = (type, status) => plan.publicacoes.filter(p => p.tipo === type && (!status || p.status === status)).length;
  Object.assign(plan.resumo, {feed:count('feed'), reels:count('reel'), reels_prontos:count('reel','pronto'),
    reels_a_produzir:count('reel','a_produzir'), feed_a_produzir:count('feed','a_produzir')});
};

