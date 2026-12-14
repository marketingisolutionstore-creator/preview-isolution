(() => {
  const grid = document.querySelector('#feed-grid');
  const tiles = new Map(Array.from(grid.children, tile => [tile.dataset.post, tile]));
  const chronological = [...tiles.keys()];
  const titles = new Map(posts.map(post => [post.id, post.produto]));
  const storageKey = 'isolution-feed-order-v1';
  const toolbar = document.createElement('div');
  toolbar.className = 'feed-order';
  toolbar.innerHTML = `
    <div class="feed-order-field">
      <label for="feed-order-mode">Ordem da grade</label>
      <select id="feed-order-mode">
        <option value="oldest">Mais antigas no topo</option>
        <option value="newest">Mais novas no topo</option>
        <option value="manual">Ordem manual</option>
      </select>
    </div>
    <form class="feed-order-manual" hidden aria-describedby="feed-order-help">
      <div class="feed-order-field feed-order-publication">
        <label for="feed-order-post">Publicação</label>
        <select id="feed-order-post"></select>
      </div>
      <div class="feed-order-field">
        <label for="feed-order-position">Posição na grade</label>
        <input id="feed-order-position" type="number" min="1" required>
      </div>
      <button type="submit" class="copy">Mover</button>
      <p id="feed-order-help">Arraste uma foto ou escolha a publicação e a posição. A posição 1 fica no topo à esquerda.</p>
    </form>
    <p class="feed-order-status" role="status"></p>`;
  grid.before(toolbar);

  const mode = toolbar.querySelector('#feed-order-mode');
  const manual = toolbar.querySelector('.feed-order-manual');
  const post = toolbar.querySelector('#feed-order-post');
  const position = toolbar.querySelector('#feed-order-position');
  const status = toolbar.querySelector('.feed-order-status');
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    saved = null;
  }
  if ([...mode.options].some(option => option.value === saved?.mode)) mode.value = saved.mode;
  let manualOrder = Array.isArray(saved?.manualOrder)
    ? [...new Set([...saved.manualOrder.filter(id => tiles.has(id)), ...chronological])]
    : mode.value === 'manual' ? [...chronological] : [];
  let order = chronological;
  let draggedId;
  let dropTarget;
  position.max = chronological.length;

  function display(selected = post.value) {
    const editing = mode.value === 'manual';
    order = editing ? manualOrder : mode.value === 'newest' ? chronological.slice().reverse() : chronological;
    manual.hidden = !editing;
    grid.classList.toggle('feed-grid-reordering', editing);
    for (const tile of tiles.values()) tile.draggable = editing;
    grid.append(...order.map(id => tiles.get(id)));
    if (editing) {
      post.replaceChildren(...order.map((id, index) => new Option(`${index + 1}. ${titles.get(id)}`, id)));
      post.value = order.includes(selected) ? selected : order[0];
      position.value = order.indexOf(post.value) + 1;
    }
  }

  function save(message) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ mode: mode.value, manualOrder }));
      status.textContent = message;
    } catch {
      status.textContent = [message, 'O navegador só permite manter esta ordem até fechar ou recarregar a página.'].filter(Boolean).join(' ');
    }
  }

  function move(id, target) {
    const current = manualOrder.indexOf(id);
    if (current < 0 || current === target || !Number.isInteger(target) || target < 0 || target >= order.length) return;
    manualOrder.splice(current, 1);
    manualOrder.splice(target, 0, id);
    display(id);
    save(`${titles.get(id)} agora está na posição ${target + 1}.`);
  }

  mode.addEventListener('change', () => {
    if (mode.value === 'manual' && !manualOrder.length) manualOrder = [...order];
    display();
    save('');
  });
  post.addEventListener('change', () => { position.value = order.indexOf(post.value) + 1; });
  manual.addEventListener('submit', event => {
    event.preventDefault();
    move(post.value, position.valueAsNumber - 1);
  });

  for (const tile of tiles.values()) {
    const image = tile.querySelector('img');
    if (image) image.draggable = false;
  }
  grid.addEventListener('dragstart', event => {
    const tile = event.target.closest('.photo-tile');
    if (mode.value !== 'manual' || !tile || !event.dataTransfer) return;
    draggedId = tile.dataset.post;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', draggedId);
  });
  grid.addEventListener('dragover', event => {
    const tile = event.target.closest('.photo-tile');
    if (!draggedId || !tile || tile.dataset.post === draggedId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    dropTarget?.classList.remove('feed-order-target');
    dropTarget = tile;
    dropTarget.classList.add('feed-order-target');
  });
  grid.addEventListener('dragleave', event => {
    if (dropTarget?.contains(event.relatedTarget)) return;
    dropTarget?.classList.remove('feed-order-target');
    dropTarget = null;
  });
  grid.addEventListener('drop', event => {
    const tile = event.target.closest('.photo-tile');
    if (!draggedId || !tile) return;
    event.preventDefault();
    move(draggedId, order.indexOf(tile.dataset.post));
    dropTarget?.classList.remove('feed-order-target');
    dropTarget = null;
    draggedId = null;
  });
  grid.addEventListener('dragend', () => {
    dropTarget?.classList.remove('feed-order-target');
    dropTarget = null;
    draggedId = null;
  });

  display();
})();
