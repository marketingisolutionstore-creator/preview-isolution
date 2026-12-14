(() => {
  'use strict';
  if (typeof DATA === 'undefined' || !DATA.planejamento) return;
  const dayPanel = document.querySelector('#stories-day');
  if (!dayPanel || document.querySelector('#preview-story-downloads')) return;
  const plan = DATA.planejamento;
  const dayMap = new Map(plan.dias.map(day => [day.data, day]));
  const weekStart = '2026-11-16', weekEnd = '2026-11-22';
  const weekDays = plan.dias.filter(day => day.data >= weekStart && day.data <= weekEnd);
  const isFile = location.protocol === 'file:';
  const prepared = DATA.recursos_stories?.downloads_preparados || {};
  const panel = document.createElement('section');
  panel.id = 'preview-story-downloads';
  panel.className = 'preview-story-downloads';
  panel.setAttribute('aria-label', 'Downloads das artes de Stories');
  panel.innerHTML = '<div class="preview-story-download-actions"><button type="button" class="copy" data-preview-story-zip="day">Baixar artes do dia</button><button type="button" class="text-button" data-preview-story-zip="week">Baixar artes de 16 a 22/11</button></div><p class="preview-story-download-note"></p><p class="preview-story-download-status" role="status" aria-live="polite"></p>';
  dayPanel.before(panel);
  const dayButton = panel.querySelector('[data-preview-story-zip="day"]');
  const weekButton = panel.querySelector('[data-preview-story-zip="week"]');
  const note = panel.querySelector('.preview-story-download-note');
  const status = panel.querySelector('.preview-story-download-status');
  let busy = false;
  const hasArt = story => typeof story.arte_final === 'string' && story.arte_final.trim() && story.arte_disponivel !== false && story.status_arquivo !== 'aguardando_importacao';
  const artStories = day => (day?.stories || []).filter(hasArt);
  const complete = day => Boolean(day?.stories?.length && day.stories.every(hasArt));
  // Explicitly deferred Reel calls are not part of this product-only delivery.
  const downloadable = day => {
    if (complete(day) || (day?.pares_de_produtos && artStories(day).length)) return true;
    if (!day?.artes_previstas_nesta_entrega || !day.reservas_nao_produzir) return false;
    const ready = day.stories.filter(story => !story.excluir_download);
    const deferred = day.stories.filter(story => story.excluir_download);
    return ready.length === day.artes_previstas_nesta_entrega && ready.every(hasArt) &&
      deferred.length === day.reservas_nao_produzir && deferred.every(story => story.status_producao === 'aguardando_referencia' && !hasArt(story));
  };
  function shownDay() {
    const id = dayPanel.querySelector('[data-story-id]')?.dataset.storyId;
    const rendered = id?.slice(0, 10);
    return dayMap.get(rendered) || dayMap.get(document.querySelector('#story-date')?.value);
  }
  function localArchive(file) {
    if (typeof file !== 'string' || !file.trim()) return null;
    const normalized = file.replace(/\\/g, '/');
    if (normalized.startsWith('/') || normalized.includes(':') || normalized.split('/').some(part => part === '..' || part === '.')) return null;
    return '../' + normalized;
  }
  const dayArchive = value => /^2026-12-\d{2}$/.test(value) && DATA.recursos_stories?.dias_com_pacote_local?.includes(value) ? '../../pacotes/stories-' + value + '.zip' : localArchive(prepared.dias?.[value]);
  const weekArchive = localArchive(prepared.semana);
  const weekComplete = weekDays.length === 7 && weekDays.every(complete);
  const weekCount = weekDays.reduce((sum, day) => sum + artStories(day).length, 0);
  function updateControls() {
    const day = shownDay(), count = artStories(day).length, date = day?.data;
    dayButton.textContent = 'Baixar as ' + count + ' artes deste dia ↗';
    weekButton.textContent = 'Baixar as ' + weekCount + ' artes de 16 a 22/11 ↗';
    dayButton.disabled = busy || !downloadable(day) || (isFile && !dayArchive(date));
    weekButton.disabled = busy || !weekComplete || (isFile && !weekArchive);
    if (!downloadable(day)) note.textContent = 'O dia selecionado ainda não tem todas as artes finais disponíveis. Os downloads individuais continuam nos Stories prontos.';
    else if (isFile && !dayArchive(date)) note.textContent = 'Não há pacote local preparado para esta data. Baixe as artes individualmente; o pacote da semana de 16 a 22/11 permanece separado.';
    else note.textContent = isFile ? 'Os pacotes locais são preparados junto às artes. O botão da semana baixa sempre os Stories de 16 a 22/11.' : 'O pacote é montado com as artes atuais. O botão da semana reúne os Stories de 16 a 22/11.';
    if (day?.pares_de_produtos && count < day.stories.length && downloadable(day) && (!isFile || dayArchive(date))) note.textContent = 'O ZIP contém as ' + count + ' artes prontas. As outras ' + (day.stories.length - count) + ' estão no roteiro e aguardam produção.';
    if (day?.reservas_nao_produzir && downloadable(day)) note.textContent = 'O pacote reúne as '+count+' artes de produtos. As '+day.reservas_nao_produzir+' chamadas do Reel aguardam definição e ficam fora do download.';
    if (weekComplete && isFile && !weekArchive) note.textContent += ' O arquivo ZIP local da semana ainda não foi preparado.';
  }
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    let crc = value;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    return crc >>> 0;
  });
  function buildStoredZip(files) {
    if (files.length > 65535) throw Error('Quantidade de arquivos acima do limite do pacote.');
    const encoder = new TextEncoder(), localChunks = [], centralChunks = [];
    const now = new Date(), year = Math.min(2107, Math.max(1980, now.getFullYear()));
    const dosDate = ((year - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
    let offset = 0;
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
  function triggerDownload(href, name) {
    const link = document.createElement('a');
    link.href = href; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
  }
  panel.addEventListener('click', async event => {
    const button = event.target.closest('[data-preview-story-zip]');
    if (!button || button.disabled || busy) return;
    const weekly = button.dataset.previewStoryZip === 'week';
    const day = shownDay(), selected = weekly ? weekDays : [day];
    if (!selected.length || selected.some(item => !downloadable(item))) return;
    const name = weekly ? 'stories-semana-16-a-22-11.zip' : 'stories-' + day.data + '.zip';
    if (isFile) {
      const href = weekly ? weekArchive : dayArchive(day.data);
      if (!href) { status.textContent = 'Não há pacote local preparado para esta seleção.'; return; }
      triggerDownload(href, name);
      status.textContent = 'Download solicitado. O pacote corresponde ' + (weekly ? 'à semana de 16 a 22/11.' : 'ao dia ' + day.data.split('-').reverse().join('/') + '.');
      return;
    }
    busy = true; updateControls(); status.textContent = 'Preparando o pacote…';
    try {
      const list = selected.flatMap(item => artStories(item).map(story => ({ day: item.data, story })));
      const files = [];
      for (const [index, item] of list.entries()) {
        const response = await fetch('../' + item.story.arte_final);
        if (!response.ok) throw Error('Uma das artes está indisponível.');
        files.push({ name: item.day + '/' + item.story.arte_final.split('/').pop(), data: new Uint8Array(await response.arrayBuffer()) });
        status.textContent = 'Preparando o pacote: ' + (index + 1) + ' de ' + list.length + ' artes.';
      }
      const href = URL.createObjectURL(buildStoredZip(files));
      triggerDownload(href, name);
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      status.textContent = 'Pacote preparado com ' + files.length + ' artes, organizadas por data.';
    } catch (error) {
      status.textContent = (error.message || 'Não foi possível montar o pacote.') + ' Os downloads individuais continuam disponíveis.';
    } finally { busy = false; updateControls(); }
  });
  document.querySelector('#story-date')?.addEventListener('change', updateControls);
  new MutationObserver(updateControls).observe(dayPanel, { childList: true });
  updateControls();
})();

