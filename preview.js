(() => {
  const entries = window.agendaNatal;
  const dates = Object.keys(entries);
  const field = document.querySelector("#date");
  const calendar = document.querySelector("#calendar");
  const previous = document.querySelector("#previous");
  const next = document.querySelector("#next");
  const productMedia = document.querySelector("#product-media");
  const formatDate = date => date.split("-").reverse().slice(0, 2).join("/");
  const node = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const link = (href, label, download) => {
    const a = node("a", label);
    a.href = href;
    if (download) a.download = "";
    return a;
  };
  function card(item) {
    const result = node("article", "", "art");
    const reel = item.reel;
    if (reel) {
      const video = node("video");
      video.src = reel.video;
      video.poster = reel.poster;
      video.width = reel.width;
      video.height = reel.height;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", item.title);
      result.append(video);
    } else if (item.art) {
      const a = link(item.art, "", false);
      a.className = "photo";
      a.target = "_blank";
      a.rel = "noopener";
      const image = node("img");
      image.src = item.art;
      image.alt = item.title;
      image.decoding = "async";
      image.loading = "lazy";
      a.append(image);
      result.append(a);
    }
    const details = node("div", "", "art-info");
    if (item.time) details.append(node("span", item.time, "hour"));
    details.append(node("h3", item.title));
    if (item.note) details.append(node("p", item.note));
    if (item.source) details.append(node("p", item.source, "source"));
    if (item.specs?.length) {
      const list = node("ul");
      for (const spec of item.specs) list.append(node("li", spec));
      details.append(list);
    }
    if (reel) details.append(link(reel.video, "Baixar Reel", true));
    else if (item.art) details.append(link(item.art, "Baixar imagem", true));
    if (item.caption) {
      const caption = node("details");
      caption.append(node("summary", "Legenda"), node("p", item.caption, "caption"));
      details.append(caption);
    }
    if (item.sticker) {
      const sticker = node("p");
      sticker.append(link(item.sticker, "Link do sticker de WhatsApp", false));
      details.append(sticker);
    }
    result.append(details);
    return result;
  }
  function show(date) {
    const entry = entries[date];
    if (!entry) return;
    field.value = date;
    const index = dates.indexOf(date);
    previous.disabled = index === 0;
    next.disabled = index === dates.length - 1;
    document.querySelector("#story-note").textContent = entry.notes;
    document.querySelector("#feed-note").textContent = entry.published
      ? "Publicado em " + formatDate(date)
      : "Publicação prevista às 19h";
    document.querySelector("#stories").replaceChildren(...entry.stories.map(card));
    document.querySelector("#feed").replaceChildren(card(entry.feed));
    productMedia.hidden = !entry.productStories.length;
    document.querySelector("#product-stories").replaceChildren(...entry.productStories.map(card));
    for (const button of calendar.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.date === date));
    }
  }
  for (const [date, entry] of Object.entries(entries)) {
    const button = node("button", "", "day-choice");
    button.type = "button";
    button.dataset.date = date;
    if (entry.offer) button.dataset.offer = "";
    button.append(node("strong", formatDate(date)), node("span", entry.feed.title));
    if (entry.published) button.append(node("small", "Feed publicado", "day-status"));
    button.addEventListener("click", () => show(date));
    calendar.append(button);
  }
  field.min = dates[0];
  field.max = dates.at(-1);
  field.addEventListener("change", () => {
    if (Object.hasOwn(entries, field.value)) show(field.value);
    else field.value = calendar.querySelector('[aria-pressed="true"]').dataset.date;
  });
  previous.addEventListener("click", () => show(dates[dates.indexOf(field.value) - 1]));
  next.addEventListener("click", () => show(dates[dates.indexOf(field.value) + 1]));
  const requested = new URLSearchParams(location.search).get("dia");
  show(Object.hasOwn(entries, requested) ? requested : "2026-12-09");
})();
