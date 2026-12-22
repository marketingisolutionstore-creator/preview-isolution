const feedCaption = require('./legenda-feed.cjs');

function applyPromotionReels(data, agenda) {
  const publications = data.planejamento.publicacoes;
  for (const [date, day] of Object.entries(agenda)) {
    const clip = day.feed?.reel;
    if (!clip || !day.offer) continue;
    const publication = publications.find(item => item.data === date && item.categoria === 'promoção');
    const post = data.posts.find(item => item.id === publication?.id);
    if (!post) throw new Error('Publicação da promoção ausente em ' + date);

    const video = {
      id: post.id + '-REEL',
      titulo: publication.titulo,
      arquivo: '../' + clip.video,
      poster: '../' + clip.poster,
      formato: 'Reel',
      duracao_segundos: clip.duration,
      largura: clip.width,
      altura: clip.height,
      data_publicacao: date,
      hora: publication.hora,
      publicacao_id: post.id,
      promocao_natal: true
    };
    Object.assign(post, {
      arquivo: video.poster, formato: 'Reel', video_id: video.id,
      legenda: feedCaption(post.legenda)
    });
    Object.assign(publication, {
      tipo: 'reel', formato: 'Reel', status: 'pronto', video_id: video.id,
      capa: video.poster, referencias: [], legenda: post.legenda,
      roteiro: [{
        etapa: 'Reel da promoção',
        cena: publication.titulo,
        orientacao: 'Usar o MP4 original da aba Vídeos com a legenda da oferta.'
      }]
    });
    data.videos = data.videos.filter(item => item.id !== video.id);
    data.videos.push(video);
  }
}

const escapeHtml = value => String(value).replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderPromotionReels(html, data) {
  const videos = data.videos.filter(video => video.promocao_natal || video.id === 'PL1224-REEL');
  if (!videos.length) return html;
  const cards = videos.map(video => {
    const title = escapeHtml(video.titulo);
    const file = '../' + escapeHtml(video.arquivo);
    const poster = '../' + escapeHtml(video.poster);
    const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' })
      .format(new Date(video.data_publicacao + 'T12:00:00Z'));
    return '<article class="video-card"><video id="' + escapeHtml(video.id) +
      '" controls playsinline preload="metadata" poster="' + poster + '" aria-label="' + title + '">' +
      '<source src="' + file + '" type="video/mp4"></video><div class="video-details">' +
      '<span class="small-label">' + date + ' · ' + escapeHtml(video.hora) + ' · Reel</span>' +
      '<h3>' + title + '</h3><div class="actions"><a class="download" href="' + file +
      '" download>Baixar Reel ↗</a></div></div></article>';
  }).join('');
  return html
    .replace('<h2>Humor e trends para assistir.</h2>', '<h2>Vídeos da iSolution.</h2>')
    .replace(/\d+ vídeos disponíveis\./, data.videos.length + ' vídeos disponíveis.')
    .replace('<div class="video-grid">', '<div class="video-grid">' + cards)
    .replace("function downloadLinks(p){if(p.imagem_pendente)", `function downloadLinks(p){const video=DATA.videos.find(item=>item.id===p.video_id);if(video)return '<a class="download" href="../'+esc(video.arquivo)+'" download>Baixar Reel ↗</a>';if(p.imagem_pendente)`)
    .replace("const p=byId[id],images=photosOf(p);", "const p=byId[id];if(p.video_id)return window.openPublication(id);const images=photosOf(p);")
    .replaceAll("' · Carrossel com '+photosOf(p).length+' fotos':'')", "' · Carrossel com '+photosOf(p).length+' fotos':p.video_id?' · Reel':'')")
    .replace("'+photosOf(p).length+'</span>':'')", "'+photosOf(p).length+'</span>':p.video_id?'<span class=\"photo-count\" aria-hidden=\"true\">▶ Reel</span>':'')")
    .replace('aria-label="Abrir fotos ', 'aria-label="Abrir publicação ');
}

function renderPublicationDownload(script) {
  return script.replace(
    "+ (p.post_id ? '<div class=\"actions\"><button",
    "+ (video ? '<div class=\"actions\"><a class=\"download\" href=\"'+safe(relative(video.arquivo))+'\" download>Baixar Reel ↗</a></div>' : p.post_id ? '<div class=\"actions\"><button"
  );
}

module.exports = { applyPromotionReels, renderPromotionReels, renderPublicationDownload };
