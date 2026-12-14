(() => {
  const initialTab = new URLSearchParams(location.search).get('aba');
  if (initialTab && document.getElementById(initialTab)?.classList.contains('panel')) {
    window.showTab(initialTab);
  }
  const products = DATA.produtos_em_fila || [];
  if (!products.length) return;
  const section = document.createElement('section');
  section.className = 'captions';
  const heading = document.createElement('h2');
  heading.textContent = 'Próximos produtos';
  section.append(heading);
  const list = document.createElement('div');
  list.className = 'caption-list';
  const href = (file, name, download = true) => {
    const a = document.createElement('a');
    a.className = 'download';
    a.href = '../../' + file;
    a.textContent = name;
    if (download) a.download = '';
    else {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    return a;
  };
  for (const product of products) {
    const card = document.createElement('article');
    card.className = 'caption-card';
    const label = document.createElement('h3');
    label.textContent = product.title;
    const status = document.createElement('p');
    status.className = 'small-label';
    status.textContent = 'Ainda não publicado';
    const photo = document.createElement('img');
    if (product.feed) {
      photo.src = '../../' + product.feed;
      photo.alt = product.title;
      photo.loading = 'lazy';
      photo.style.cssText = 'display:block;width:min(100%,300px);margin:12px 0;border-radius:10px';
    }
    const caption = document.createElement('p');
    caption.textContent = product.caption || '';
    const links = document.createElement('div');
    links.className = 'actions';
    if (product.feed) {
      links.append(href(product.feed, 'Baixar feed'));
    }
    card.append(label, status);
    if (product.feed) card.append(photo);
    card.append(caption, links);
    if (product.stories?.length) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = 'Ver Stories';
      const frames = document.createElement('div');
      frames.className = 'story-grid';
      for (const [index, story] of product.stories.entries()) {
        const frame = document.createElement('div');
        const thumbnail = document.createElement('img');
        thumbnail.src = '../../' + story.art;
        thumbnail.alt = story.title || 'Story ' + (index + 1);
        thumbnail.loading = 'lazy';
        thumbnail.style.cssText = 'display:block;width:100%;max-width:200px;height:auto;margin:12px 0';
        const link = href(story.art, '', false);
        link.append(thumbnail);
        frame.append(link, href(story.art, 'Baixar Story ' + (index + 1)));
        frames.append(frame);
      }
      details.append(summary, frames);
      card.append(details);
    }
    list.append(card);
  }
  section.append(list);
  document.getElementById('feed').append(section);
})();
