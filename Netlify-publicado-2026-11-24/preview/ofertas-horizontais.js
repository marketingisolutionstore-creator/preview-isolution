(() => {
  const panel=document.querySelector('#ofertas-horizontais');
  if(!panel)return;
  panel.innerHTML='<div class="horizontal-library"><span class="small-label">Black Friday · artes horizontais</span><h2>Ofertas em preto e vermelho.</h2><p class="note">46 ofertas, cada uma nas duas cores da paleta iSolution: vermelho, grafite, cinzas e branco. São 92 PNGs de 1600 × 900 px, com os preços e percentuais aprovados.</p><div class="actions"><a class="download" href="../ofertas-black-1600x900/index.html" target="_blank" rel="noopener">Abrir galeria em tela inteira</a><a class="download" href="../ofertas-black-1600x900/Roteiro-Ofertas-1600x900.csv" download>Baixar lista das ofertas</a></div><iframe class="horizontal-gallery-frame" title="Galeria das 46 ofertas Black Friday em versões preta e vermelha" loading="lazy"></iframe></div>';
  const frame=panel.querySelector('iframe');
  function load(){if(!frame.getAttribute('src'))frame.src='../ofertas-black-1600x900/index.html';}
  document.querySelector('[data-tab="ofertas-horizontais"]').addEventListener('click',load);
  const shortcut=document.createElement('aside');shortcut.className='horizontal-shortcut';
  shortcut.innerHTML='<strong>Novas ofertas em 1600 × 900 px</strong><p>As 46 ofertas também estão disponíveis nas versões preta e vermelha, com a nova paleta iSolution.</p><button type="button" data-open-horizontal>Ver ofertas horizontais</button>';
  document.querySelector('#black-friday')?.prepend(shortcut);
  shortcut.querySelector('button').addEventListener('click',()=>{showTab('ofertas-horizontais');load();panel.scrollIntoView({behavior:'smooth',block:'start'});});
  if(new URLSearchParams(location.search).get('aba')==='ofertas-horizontais'){showTab('ofertas-horizontais');load();}
})();
