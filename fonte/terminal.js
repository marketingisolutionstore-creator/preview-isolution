// The stream is visual only. Its source lines and filenames are local examples.
const output = document.querySelector('#output');
const pause = document.querySelector('#pause');
const fullscreen = document.querySelector('#fullscreen');
const progress = document.querySelector('#progress');
const percent = document.querySelector('#percent');
const phase = document.querySelector('#phase');
const batch = document.querySelector('#batch');
const elapsed = document.querySelector('#elapsed');
const minute = 60_000;
const pad = (number, length = 2) => String(number).padStart(length, '0');
const formats = [
  { folder: 'stories', width: 1080, height: 1920 },
  { folder: 'feed', width: 1080, height: 1350 },
  { folder: 'thumbnails', width: 540, height: 675 },
  { folder: 'reels', width: 1080, height: 1920 }
];

function buildQueue(number) {
  const { folder, width, height } = formats[(number - 1) % formats.length];
  const id = pad(number, 3);
  const paths = Array.from({ length: 8 }, (_, i) => `${folder}/${id}-${pad(i + 1)}`);
  const events = [];
  const add = (kind, text) => events.push({ kind, text });
  const code = snippet => snippet.split('\n').forEach(line => add('code', line));
  const step = (name, text) => events.push({ kind: 'info', name, text: `› ${text}` });
  const duration = () => Math.floor(100 + Math.random() * 730);

  step('Lendo arquivos', `[queue] batch=${id}  source=./media/${folder}  files=${paths.length}`);
  code(`async function build_${id}(source, output) {
  const files = await scan(source, {
    extensions: ['.jpg', '.png', '.webp'],
    recursive: true,
    concurrency: 4
  });
  const inputs = await Promise.all(files.map(readMetadata));`);
  for (const path of paths) add('done', `✓  scan    ${path}.png   ${duration()} ms`);

  step('Preparando imagens', `[image] resize pipeline   ${width} × ${height}   sRGB`);
  code(`  const resize = image => image
    .rotate()
    .resize(${width}, ${height}, {
      fit: 'cover',
      position: 'centre'
    })
    .toColourspace('srgb');
  const frames = inputs.map(input => resize(open(input.path)));`);
  for (const path of paths) add('done', `✓  resize  ${path}   ${width}x${height}   ${duration()} ms`);

  step('Renderizando', `[render] loading layout: templates/${folder}.ts`);
  code(`  const layout = await loadTemplate('${folder}');
  const layers = await Promise.all(inputs.map(input =>
    layout.compose({
      title: input.title,
      background: input.palette.base,
      viewport: [${width}, ${height}]
    })
  ));
  const renders = frames.map((frame, i) => frame.composite(layers[i]));`);
  for (const path of paths) add('done', `✓  render  ${path}   layers=3   ${duration()} ms`);

  step('Otimizando arquivos', `[encode] webp   quality=92   workers=4`);
  code(`  const assets = await Promise.all(renders.map(async (image, i) => {
    const buffer = await image.webp({ quality: 92 }).toBuffer();
    return {
      name: inputs[i].name,
      hash: digest(buffer),
      size: buffer.length,
      buffer
    };
  }));`);
  for (const path of paths) {
    const size = (0.35 + Math.random() * 1.7).toFixed(2);
    add('done', `✓  encode  ${path}.webp   ${size} MB   ${duration()} ms`);
  }

  step('Verificando o lote', `[verify] checking output/${folder}/manifest-${id}.json`);
  code(`  for (const asset of assets) {
    await verifyChecksum(asset.buffer, asset.hash);
    await output.write(asset.name, asset.buffer);
  }
  return output.manifest();
}
await build_${id}('./media/${folder}', preview);`);
  for (const path of paths) {
    const hash = Math.random().toString(16).slice(2, 14);
    add('done', `✓  verify  ${path}.webp   sha256:${hash}   OK`);
  }
  add('info', `[queue] batch=${id} complete   ·   ${paths.length} assets ready   ·   preparing next batch…`);
  return events;
}

function writeCode(target, code) {
  const tokens = /('[^']*')|(\b(?:async|function|await|return|const|for|of|true)\b)|(\b\w+(?=\())|(\b\d+\b)/g;
  let start = 0;
  for (const match of code.matchAll(tokens)) {
    target.append(code.slice(start, match.index));
    const token = document.createElement('span');
    token.className = match[2] ? 'keyword' : match[3] ? 'fn' : 'literal';
    token.textContent = match[0];
    target.append(token);
    start = match.index + match[0].length;
  }
  target.append(code.slice(start));
}

function appendLine({ kind, text, name }, time) {
  if (name) phase.textContent = name;
  const row = document.createElement('div');
  row.className = 'row';
  const stamp = document.createElement('span');
  stamp.className = 'stamp';
  stamp.textContent = time.toTimeString().slice(0, 8) + '.' + pad(time.getMilliseconds(), 3);
  const message = document.createElement('span');
  message.className = 'message ' + kind;
  if (kind === 'code') writeCode(message, text);
  else message.textContent = text;
  row.append(stamp, message);
  output.append(row);
  if (output.childElementCount > 180) output.firstElementChild.remove();
}

let started = performance.now();
let pausedAt = null;
let currentBatch = 0;
let queue = [];
let nextLine = 0;
let timer;

function update() {
  const runtime = performance.now() - started;
  const number = Math.floor(runtime / minute) + 1;
  const position = runtime % minute;
  if (currentBatch !== number) {
    currentBatch = number;
    batch.textContent = `Lote ${pad(number, 3)}`;
    queue = buildQueue(number);
    nextLine = 0;
  }

  // Derive the visible position from elapsed time, even after a background tab was throttled.
  const count = 1 + Math.floor(position / minute * queue.length);
  if (nextLine < count) {
    const batchStarted = Date.now() - position;
    while (nextLine < count) {
      const time = new Date(batchStarted + nextLine * minute / queue.length);
      appendLine(queue[nextLine], time);
      nextLine++;
    }
    output.scrollTop = output.scrollHeight;
  }
  progress.value = position;
  percent.textContent = Math.round(position / minute * 100) + '%';
  elapsed.textContent = [Math.floor(runtime / 3600000), Math.floor(runtime / minute) % 60,
    Math.floor(position / 1000)].map(value => pad(value)).join(':');
}

function run() {
  update();
  timer = setInterval(update, 200);
}

let pausedPhase;
pause.addEventListener('click', () => {
  if (pausedAt === null) {
    clearInterval(timer);
    pausedAt = performance.now();
    pausedPhase = phase.textContent;
    pause.textContent = 'Retomar';
    phase.textContent = 'Pausado';
  } else {
    started += performance.now() - pausedAt;
    pausedAt = null;
    pause.textContent = 'Pausar';
    phase.textContent = pausedPhase;
    run();
  }
  document.body.classList.toggle('paused', pausedAt !== null);
});

fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    fullscreen.hidden = true;
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
});

const startup = [
  { kind: 'command', text: '❯ npm run preview -- --watch' },
  { kind: 'info', text: 'iSolution / render-worker   ·   mode=watch   ·   concurrency=4' },
  { kind: 'done', text: '✓  Loaded preview.config.ts' },
  { kind: 'done', text: '✓  Resolved templates and font metrics' },
  { kind: 'code', text: "import { createPipeline } from './render/pipeline.js';" },
  { kind: 'code', text: 'const preview = await createPipeline({' },
  { kind: 'code', text: "  root: './media'," },
  { kind: 'code', text: "  output: './preview'," },
  { kind: 'code', text: '  concurrency: 4,' },
  { kind: 'code', text: '  cache: true' },
  { kind: 'code', text: '});' },
  { kind: 'done', text: '✓  Image processing pipeline initialized' }
];
startup.forEach((line, i) => appendLine(line, new Date(Date.now() - (startup.length - i) * 45)));
run();
