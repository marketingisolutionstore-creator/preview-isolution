(() => {
  'use strict';
  const panel = document.getElementById('black-friday');
  const source = window.ISOLUTION_BLACK;
  if (!panel || !Array.isArray(source) || panel.dataset.bfReady) return;
  panel.dataset.bfReady = 'true';
  const data = source.slice().sort((a, b) => a.data.localeCompare(b.data));
  const base = '../black-friday/';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const dateLabel = value => value.split('-').reverse().join('/');
  const asset = story => base + story.arquivo + '?v=' + encodeURIComponent((story.sha256 || '').slice(0, 12));
  const phaseNames = [...new Set(data.map(day => day.fase))];
  const groupCount = data.reduce((total, day) => total + day.grupos.length, 0);
  const storyCount = data.reduce((total, day) => total + day.grupos.reduce((count, group) => count + group.stories.length, 0), 0);
  const productCount = new Set(data.flatMap(day => day.grupos.flatMap(group => group.skus))).size;
  const storyMap = new Map(data.flatMap(day => day.grupos.flatMap(group => group.stories.map(story => [story.id, story]))));
  let busy = false;

  panel.innerHTML = `
    <div class="bf-library">
      <div class="bf-intro">
        <span class="bf-eyebrow">@isolution · campanha de ofertas</span>
        <h2>Black Friday.<br><span>Mais uma semana de ofertas.</span></h2>
        <p>De ${esc(dateLabel(data[0]?.data || '2026-11-23'))} a ${esc(dateLabel(data.at(-1)?.data || '2026-12-04'))}, com os produtos e as artes na ordem do roteiro.</p>
        <div class="bf-metrics" aria-label="Resumo da campanha">
          <span><strong>${storyCount}</strong> Stories</span>
          <span><strong>${groupCount}</strong> grupos</span>
          <span><strong>${productCount}</strong> produtos</span>
          <span><strong>${data.length}</strong> dias</span>
        </div>
        <div class="bf-phases" aria-label="Fases da campanha">
          <p><strong>23 a 26/11</strong>Esquenta Black</p>
          <p><strong>27/11</strong>Black Friday</p>
          <p><strong>28/11 a 04/12</strong>Black Friday Estendida</p>
        </div>
        <p class="bf-summary">Cada grupo tem uma apresentação e uma oferta. São 12 Stories nos dias 23 e 24/11, 10 de 25 a 27/11, 6 de 28/11 a 02/12 e 4 nos dias 03 e 04/12. A Black Friday Estendida reúne os descontos de 40% a 90%.</p>
        <div class="bf-documents" aria-label="Roteiros e planilhas da campanha">
          <a href="${base}Roteiro-e-Produtos-dos-Stories.xlsx" download>Baixar roteiro e produtos</a>
          <a href="${base}Planilha-Estoque-com-Roteiro.xlsx" download>Baixar estoque e roteiro</a>
          <a href="${base}Roteiro-de-postagem.md" download>Baixar roteiro em texto</a>
          <a href="${base}Calendario-de-Stories.csv" download>Baixar calendário em CSV</a>
        </div>
      </div>
      <div class="bf-filter-bar" role="search" aria-label="Filtrar Stories da Black Friday">
        <label class="bf-search-label" for="bf-search">Buscar produto, modelo ou SKU
          <input id="bf-search" type="search" placeholder="Ex.: iPhone 15, verde ou SKU" autocomplete="off">
        </label>
        <label for="bf-date-from">De
          <input id="bf-date-from" type="date" min="${esc(data[0]?.data || '')}" max="${esc(data.at(-1)?.data || '')}">
        </label>
        <label for="bf-date-to">Até
          <input id="bf-date-to" type="date" min="${esc(data[0]?.data || '')}" max="${esc(data.at(-1)?.data || '')}">
        </label>
        <label for="bf-phase">Fase
          <select id="bf-phase"><option value="">Todas as fases</option>${phaseNames.map(phase => `<option value="${esc(phase)}">${esc(phase)}</option>`).join('')}</select>
        </label>
        <button type="button" class="bf-button bf-button-plain" id="bf-clear">Limpar filtros</button>
      </div>
      <p id="bf-counter" class="bf-counter" aria-live="polite"></p>
      <p id="bf-download-status" class="bf-download-status" role="status" aria-live="polite"></p>
      <div id="bf-days"></div>
      <dialog id="bf-lightbox" class="bf-lightbox" aria-label="Visualizar arte do Story">
        <button type="button" class="bf-button bf-lightbox-close" aria-label="Fechar imagem">Fechar</button>
        <img alt="">
      </dialog>
    </div>`;

  const query = panel.querySelector('#bf-search');
  const from = panel.querySelector('#bf-date-from');
  const to = panel.querySelector('#bf-date-to');
  const phase = panel.querySelector('#bf-phase');
  const days = panel.querySelector('#bf-days');
  const counter = panel.querySelector('#bf-counter');
  const status = panel.querySelector('#bf-download-status');
  const lightbox = panel.querySelector('#bf-lightbox');
  const large = lightbox.querySelector('img');
  const normalized = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

  function render() {
    const search = normalized(query.value.trim());
    const invalidDates = Boolean(from.value && to.value && from.value > to.value);
    const selected = invalidDates ? [] : data.filter(day => (!from.value || day.data >= from.value) && (!to.value || day.data <= to.value) && (!phase.value || day.fase === phase.value)).map(day => ({
      ...day,
      grupos: day.grupos.filter(group => !search || normalized([day.data, day.data_pt_br, day.fase, group.titulo, ...group.skus, ...group.stories.map(story => story.exacttext)].join(' ')).includes(search))
    })).filter(day => day.grupos.length);
    const visibleGroups = selected.reduce((total, day) => total + day.grupos.length, 0);
    const visibleStories = selected.reduce((total, day) => total + day.grupos.reduce((count, group) => count + group.stories.length, 0), 0);
    counter.textContent = `${selected.length} dias · ${visibleGroups} grupos · ${visibleStories} Stories`;
    days.innerHTML = selected.length ? selected.map(day => `
      <article class="bf-day" data-bf-date="${esc(day.data)}">
        <div class="bf-day-heading">
          <div><span class="bf-day-phase">${esc(day.fase)}</span><h3>${esc(day.data_pt_br)}</h3><p>${day.grupos.length} grupos · ${day.grupos.reduce((total, group) => total + group.stories.length, 0)} Stories</p></div>
          <button type="button" class="bf-button bf-day-download" data-bf-download-day="${esc(day.data)}"${busy ? ' disabled' : ''}>Baixar artes deste dia</button>
        </div>
        ${day.grupos.map(group => `
          <section class="bf-group" data-bf-block="${group.bloco}">
            <div class="bf-group-heading"><div><span class="bf-group-label">Grupo B${String(group.bloco).padStart(2, '0')}</span><h4>${esc(group.titulo)}</h4><p class="bf-sku">SKU ${group.skus.map(esc).join(' · ')}</p></div><div class="bf-offer"><p class="bf-price">${esc(group.preco)}</p>${group.desconto_no_texto ? `<p class="bf-discount">${esc(group.desconto_no_texto)}</p>` : ''}</div></div>
            <div class="bf-pair">${group.stories.map(story => `
              <div class="bf-story" data-bf-story-id="${esc(story.id)}">
                <div class="bf-story-heading"><strong>Story ${String(story.ordem_no_dia).padStart(2, '0')}</strong><span>${story.story === 1 ? 'Apresentação' : 'Oferta'}</span></div>
                <button type="button" class="bf-art-button" data-bf-open="${esc(story.id)}" aria-label="Ampliar ${esc(group.titulo)} — Story ${story.ordem_no_dia}"><img loading="lazy" src="${esc(asset(story))}" alt="${esc(group.titulo)} — ${story.story === 1 ? 'Apresentação' : 'Oferta'}"></button>
                <div class="bf-story-actions"><a href="${esc(base + story.arquivo)}" download>Baixar PNG</a><a href="${esc(base + story.arquivo)}" target="_blank" rel="noopener">Abrir arte</a><button type="button" class="bf-button bf-button-plain" data-bf-copy="${esc(story.id)}">Copiar texto</button></div>
                <details class="bf-story-text"><summary>Texto do Story</summary><p>${esc(story.exacttext)}</p></details>
              </div>`).join('')}</div>
          </section>`).join('')}
      </article>`).join('') : `<div class="bf-empty">${invalidDates ? 'Escolha uma data inicial anterior ou igual à data final.' : 'Nenhum Story encontrado. Ajuste a busca ou limpe os filtros.'}</div>`;
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(text); return; }
      catch (error) { /* A seleção manual abaixo cobre a permissão de clipboard negada. */ }
    }
    const field = document.createElement('textarea');
    field.value = text;
    field.style.position = 'fixed';
    field.style.left = '-9999px';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    if (!copied) throw Error('Abra o texto do Story para copiá-lo.');
  }

  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    let crc = value;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    return crc >>> 0;
  });
  function storedZip(files) {
    const encoder = new TextEncoder(), localChunks = [], centralChunks = [];
    const now = new Date(), year = Math.min(2107, Math.max(1980, now.getFullYear()));
    const dosDate = ((year - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
    let offset = 0;
    if (files.length > 65535) throw Error('Quantidade de arquivos acima do limite do pacote.');
    for (const file of files) {
      const name = encoder.encode(file.name), bytes = file.data;
      if (name.length > 65535 || bytes.length > 0xffffffff) throw Error('Arquivo acima do limite do pacote.');
      let crc = 0xffffffff;
      for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
      crc = (crc ^ 0xffffffff) >>> 0;
      const local = new Uint8Array(30 + name.length), header = new DataView(local.buffer);
      header.setUint32(0, 0x04034b50, true);
      header.setUint16(4, 20, true); header.setUint16(6, 0x800, true);
      header.setUint16(10, dosTime, true); header.setUint16(12, dosDate, true);
      header.setUint32(14, crc, true); header.setUint32(18, bytes.length, true);
      header.setUint32(22, bytes.length, true); header.setUint16(26, name.length, true);
      local.set(name, 30);
      const central = new Uint8Array(46 + name.length), directory = new DataView(central.buffer);
      directory.setUint32(0, 0x02014b50, true);
      directory.setUint16(4, 20, true); directory.setUint16(6, 20, true);
      directory.setUint16(8, 0x800, true);
      directory.setUint16(12, dosTime, true); directory.setUint16(14, dosDate, true);
      directory.setUint32(16, crc, true); directory.setUint32(20, bytes.length, true);
      directory.setUint32(24, bytes.length, true); directory.setUint16(28, name.length, true);
      directory.setUint32(42, offset, true); central.set(name, 46);
      localChunks.push(local, bytes); centralChunks.push(central);
      offset += local.length + bytes.length;
      if (offset > 0xffffffff) throw Error('Pacote acima do limite de tamanho.');
    }
    const centralSize = centralChunks.reduce((sum, bytes) => sum + bytes.length, 0);
    if (offset + centralSize > 0xffffffff) throw Error('Pacote acima do limite de tamanho.');
    const end = new Uint8Array(22), header = new DataView(end.buffer);
    header.setUint32(0, 0x06054b50, true);
    header.setUint16(8, files.length, true); header.setUint16(10, files.length, true);
    header.setUint32(12, centralSize, true); header.setUint32(16, offset, true);
    return new Blob([...localChunks, ...centralChunks, end], { type: 'application/zip' });
  }
  function download(href, filename) {
    const link = document.createElement('a');
    link.href = href; link.download = filename;
    document.body.append(link); link.click(); link.remove();
  }
  async function downloadDay(value) {
    const day = data.find(item => item.data === value);
    if (!day || busy) return;
    const filename = 'isolution-black-' + day.data + '.zip';
    if (location.protocol === 'file:') {
      const archive = window.ISOLUTION_BLACK_DOWNLOADS?.[value];
      if (typeof archive === 'string' && archive && !archive.includes(':') && !archive.split('/').includes('..')) {
        download(base + archive, filename);
        status.textContent = 'Download das artes de ' + day.data_pt_br + ' solicitado.';
      } else {
        status.textContent = 'Para baixar o pacote do dia, abra a versão publicada do preview. Os PNGs podem ser baixados individualmente abaixo.';
      }
      return;
    }
    const stories = day.grupos.flatMap(group => group.stories).slice().sort((a, b) => a.ordem_no_dia - b.ordem_no_dia);
    busy = true;
    panel.querySelectorAll('[data-bf-download-day]').forEach(button => { button.disabled = true; });
    status.textContent = 'Preparando as artes de ' + day.data_pt_br + '…';
    try {
      const files = [];
      for (const [index, story] of stories.entries()) {
        const response = await fetch(asset(story));
        if (!response.ok) throw Error('Uma das artes está indisponível.');
        files.push({ name: day.data + '/' + story.arquivo.split('/').at(-1), data: new Uint8Array(await response.arrayBuffer()) });
        status.textContent = `Preparando ${day.data_pt_br}: ${index + 1} de ${stories.length} artes.`;
      }
      const href = URL.createObjectURL(storedZip(files));
      download(href, filename);
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      status.textContent = `Pacote de ${day.data_pt_br} pronto com ${files.length} artes na ordem de postagem.`;
    } catch (error) {
      status.textContent = (error.message || 'Não foi possível montar o pacote.') + ' Os downloads individuais continuam disponíveis.';
    } finally {
      busy = false;
      panel.querySelectorAll('[data-bf-download-day]').forEach(button => { button.disabled = false; });
    }
  }

  query.addEventListener('input', render);
  [from, to, phase].forEach(control => control.addEventListener('change', render));
  panel.querySelector('#bf-clear').addEventListener('click', () => {
    query.value = ''; from.value = ''; to.value = ''; phase.value = ''; render(); query.focus();
  });
  panel.addEventListener('click', async event => {
    const openButton = event.target.closest('[data-bf-open]');
    if (openButton) {
      const story = storyMap.get(openButton.dataset.bfOpen);
      if (story) {
        large.src = asset(story); large.alt = 'Arte do ' + story.id;
        if (!lightbox.open) lightbox.showModal();
      }
      return;
    }
    const copyButton = event.target.closest('[data-bf-copy]');
    if (copyButton) {
      const story = storyMap.get(copyButton.dataset.bfCopy);
      if (!story) return;
      try { await copyText(story.exacttext); status.textContent = 'Texto do ' + story.id + ' copiado.'; }
      catch (error) { status.textContent = error.message || 'Abra o texto do Story para copiá-lo.'; }
      return;
    }
    const dayButton = event.target.closest('[data-bf-download-day]');
    if (dayButton && !dayButton.disabled) await downloadDay(dayButton.dataset.bfDownloadDay);
  });
  lightbox.querySelector('button').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.close(); });
  lightbox.addEventListener('close', () => large.removeAttribute('src'));
  document.addEventListener('click', event => {
    if (event.target.closest('[data-open-black-friday]') && typeof window.showTab === 'function') {
      window.showTab('black-friday');
      panel.scrollIntoView({ block: 'start' });
    }
  });
  render();
})();
