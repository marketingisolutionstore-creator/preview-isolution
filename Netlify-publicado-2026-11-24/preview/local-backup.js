(() => {
  'use strict';
  const draftKey = DATA.planejamento.chave_rascunhos || ('isolution-story-drafts-v1-' + DATA.planejamento.inicio + '-' + DATA.planejamento.fim);
  const scheduledKey = 'isolution-scheduled-publications-v1';
  const panel = document.createElement('div');
  panel.className = 'local-tools';
  panel.innerHTML = '<div><strong>Versão local · iSolution</strong><p>Textos editados e marcações ficam neste navegador. Salve um backup para levar as alterações a outro computador.</p></div><div class="local-tool-actions"><button type="button" data-local-export>Salvar backup</button><button type="button" data-local-import>Restaurar backup</button><input type="file" accept=".json,application/json" hidden data-local-file></div><p class="local-tool-note">A restauração substitui os textos editados e as marcações deste navegador. Fotos e vídeos acompanham a pasta do projeto.</p><p class="local-tool-status" role="status" aria-live="polite"></p>';
  document.querySelector('header').after(panel);
  const status = message => { panel.querySelector('.local-tool-status').textContent = message; };
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; } };
  panel.querySelector('[data-local-export]').addEventListener('click', () => {
    try {
      const backup = { format:'isolution-preview-backup-v1', exported_at:new Date().toISOString(), period:{ inicio:DATA.planejamento.inicio,fim:DATA.planejamento.fim }, story_drafts:read(draftKey), scheduled_publications:read(scheduledKey) };
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type:'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'isolution-backup-' + new Date().toISOString().slice(0,10) + '.json'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      status('Backup preparado. Guarde o arquivo junto à pasta do projeto.');
    } catch { status('Não foi possível salvar o backup. Verifique se o navegador permite armazenamento local.'); }
  });
  const input = panel.querySelector('[data-local-file]');
  panel.querySelector('[data-local-import]').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files[0]; if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('O arquivo de backup é muito grande.');
      const data = JSON.parse(await file.text());
      const object = value => value && typeof value === 'object' && !Array.isArray(value);
      if (data.format !== 'isolution-preview-backup-v1' || !object(data.story_drafts) || !object(data.scheduled_publications)) throw Error('Selecione um backup exportado por este preview.');
      if (data.period?.inicio !== DATA.planejamento.inicio || data.period?.fim !== DATA.planejamento.fim) throw Error('O backup pertence a outro período de planejamento.');
      const allowedAngles = new Set(['auto','threequarter','macro','usage','top','hero']);
      const ids = new Set(DATA.planejamento.dias.flatMap(d => d.stories).map(s => s.id));
      const pubKeys = new Set(DATA.planejamento.publicacoes.map(p => p.data + ':' + p.id));
      const drafts = Object.create(null), scheduled = Object.create(null);
      for (const [id, draft] of Object.entries(data.story_drafts)) if (ids.has(id) && object(draft)) {
        const clean = {}; if (typeof draft.text === 'string') clean.text = draft.text; if (allowedAngles.has(draft.angle)) clean.angle = draft.angle; if (Object.keys(clean).length) drafts[id] = clean;
      }
      for (const [id, value] of Object.entries(data.scheduled_publications)) if (pubKeys.has(id) && typeof value === 'boolean') scheduled[id] = value;
      const oldDrafts = localStorage.getItem(draftKey), oldScheduled = localStorage.getItem(scheduledKey);
      try { localStorage.setItem(draftKey, JSON.stringify(drafts)); localStorage.setItem(scheduledKey, JSON.stringify(scheduled)); }
      catch (error) { for (const [key,value] of [[draftKey,oldDrafts],[scheduledKey,oldScheduled]]) { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key,value); } throw error; }
      location.reload();
    } catch (error) { status(error.message || 'Não foi possível restaurar o backup. Seus dados foram preservados.'); }
    finally { input.value = ''; }
  });
})();
