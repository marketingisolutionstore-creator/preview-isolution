const whatsappLink = 'https://acesse.one/4VET2kB';
const whatsappCall = 'Clique no link e fale com a gente pelo WhatsApp.';
const previousCall = /^(?:Clique no link e fale com a gente|Fale com a gente) (?:no|pelo) WhatsApp\b/i;
const oldContact = /@isolution|\bno direct\b/i;
const invitation = /^(?:Fale|Chame|Consulte|Confira|Conheça|Peça|Veja|Para escolher)\b/i;

function updateContact(paragraph) {
  if (previousCall.test(paragraph) || paragraph === whatsappLink) return '';
  if (!oldContact.test(paragraph)) return paragraph;

  return paragraph.split(/(?<=[.!?])\s+/).map(sentence => {
    if (!oldContact.test(sentence)) return sentence;
    if (sentence.startsWith('Conte nos comentários e conheça ')) return 'Conte nos comentários.';
    if (/^(?:Envie|Peça uma demonstração)\b/i.test(sentence)) {
      return sentence.replace(/\s+no direct(?: da @isolution)?|\s+[àa] @isolution/gi, '');
    }
    return invitation.test(sentence) ? '' : sentence;
  }).filter(Boolean).join(' ');
}

function feedCaption(caption) {
  const text = caption?.trim() || '';
  if (!text) return '';
  // Preserva chamadas personalizadas que já terminam com o link da loja.
  if (text.endsWith('\n' + whatsappLink) && /\bWhatsApp\b/i.test(text) && !oldContact.test(text)) return text;
  const paragraphs = text.split(/\r?\n[ \t]*\r?\n/);
  const hashtags = paragraphs.at(-1)?.startsWith('#') ? paragraphs.pop() : null;
  const copy = paragraphs.map(updateContact).filter(Boolean);
  return [...copy, whatsappCall + '\n' + whatsappLink, hashtags].filter(Boolean).join('\n\n');
}

module.exports = feedCaption;
