'use strict';

const byId = (id) => document.getElementById(id);
const video = document.querySelector('video');
const audio = document.querySelector('#audio-pane audio');
const bonusAudio = byId('bonus-audio');
const bonus = byId('bonus');

function selectButtons(selector, key, value) {
  for (const button of document.querySelectorAll(selector)) {
    button.setAttribute('aria-pressed', String(button.dataset[key] === value));
  }
}

for (const button of document.querySelectorAll('[data-player]')) {
  button.addEventListener('click', () => {
    const mode = button.dataset.player;
    const from = mode === 'audio' ? video : audio;
    const to = mode === 'audio' ? audio : video;
    if (button.getAttribute('aria-pressed') === 'true') return;
    const resume = !from.paused && !from.ended;
    const time = from.currentTime;
    from.pause();
    to.currentTime = time;
    selectButtons('[data-player]', 'player', mode);
    byId('audio-pane').hidden = mode !== 'audio';
    byId('video-pane').hidden = mode !== 'video';
    if (resume) to.play().catch(() => {});
  });
}
for (const media of [video, ...video.querySelectorAll('source'), audio]) {
  media.addEventListener('error', () => { byId('media-error').hidden = false; });
}

for (const player of [video, audio, bonusAudio]) {
  player.addEventListener('play', () => {
    for (const other of [video, audio, bonusAudio]) {
      if (other !== player) other.pause();
    }
  });
}
bonus.addEventListener('toggle', () => {
  if (!bonus.open) bonusAudio.pause();
});
function openLinkedBonus() {
  if (location.hash === '#bonus') bonus.open = true;
}
window.addEventListener('hashchange', openLinkedBonus);
openLinkedBonus();

const canvas = byId('model');
const context = canvas.getContext('2d');
const rotation = byId('rotation');
const fullCircle = Math.PI * 2;
const tilt = 23.5 * Math.PI / 180;
let model = 'day';
let month = 'june';
const surface = document.createElement('canvas');
surface.width = surface.height = 210;
const paint = surface.getContext('2d');
const texture = new Image();
let terrain = null;
texture.addEventListener('load', () => {
  const map = document.createElement('canvas');
  map.width = texture.naturalWidth;
  map.height = texture.naturalHeight;
  const reader = map.getContext('2d');
  reader.drawImage(texture, 0, 0);
  try {
    terrain = reader.getImageData(0, 0, map.width, map.height);
    draw();
  } catch {
    // The diagram remains usable if the browser restricts access to image pixels.
  }
});
texture.src = canvas.dataset.earthMap;

function drawTerrain(x, y, radius, rotationAngle, equatorTilt) {
  if (!terrain || !paint) return;
  const art = paint.createImageData(surface.width, surface.height);
  const polar = equatorTilt === null;
  const mapX = terrain.width;
  const mapY = terrain.height;
  const mapPixels = terrain.data;
  const sinTilt = Math.sin(equatorTilt ?? 0);
  const cosTilt = Math.cos(equatorTilt ?? 0);
  const prime = polar ? 55.27 * Math.PI / 180 + Math.PI / 2 - rotationAngle : 0.65;
  for (let row = 0; row < surface.height; row += 1) {
    const north = 1 - 2 * (row + .5) / surface.height;
    for (let column = 0; column < surface.width; column += 1) {
      const east = 2 * (column + .5) / surface.width - 1;
      const depthSquared = 1 - east * east - north * north;
      if (depthSquared < 0) continue;
      const depth = Math.sqrt(depthSquared);
      const latitude = Math.asin(polar ? depth : east * sinTilt + north * cosTilt);
      const longitude = prime + (polar ? Math.atan2(east, north) : Math.atan2(east * cosTilt - north * sinTilt, depth));
      const mapColumn = Math.floor(((longitude / fullCircle + 1.5) % 1) * mapX);
      const mapRow = Math.floor((.5 - latitude / Math.PI) * (mapY - 1));
      const input = (mapRow * mapX + mapColumn) * 4;
      const output = (row * surface.width + column) * 4;
      const edge = .72 + .28 * depth;
      art.data[output] = mapPixels[input] * edge;
      art.data[output + 1] = mapPixels[input + 1] * edge;
      art.data[output + 2] = mapPixels[input + 2] * edge;
      art.data[output + 3] = 255;
    }
  }
  paint.putImageData(art, 0, 0);
  context.drawImage(surface, x - radius, y - radius, radius * 2, radius * 2);
}


function circle(x, y, radius, fill) {
  context.beginPath();
  context.arc(x, y, radius, 0, fullCircle);
  context.fillStyle = fill;
  context.fill();
}

function line(x, y, endX, endY, color, width = 2) {
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(endX, endY);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function label(text, x, y, color = '#cedbf0', size = 22, align = 'center') {
  context.font = `650 ${size}px system-ui`;
  context.textAlign = align;
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, x, y);
}

function drawSun(x, y, earthX, radius) {
  const glow = context.createRadialGradient(x, y, 22, x, y, 105);
  glow.addColorStop(0, '#ffbd66aa');
  glow.addColorStop(1, '#ffbd6600');
  circle(x, y, 105, glow);
  const disk = context.createRadialGradient(x - 15, y - 15, 6, x, y, 54);
  disk.addColorStop(0, '#fff4ba');
  disk.addColorStop(1, '#ffad55');
  circle(x, y, 52, disk);
  label('Солнце', x, y + 90, '#ffdc94', 24);
  const side = Math.sign(earthX - x);
  for (const offset of [-52, 0, 52]) {
    const startX = x + side * 72;
    const endX = earthX - side * (radius + 22);
    const rayY = y + offset;
    line(startX, rayY, endX, rayY, '#b99558', 2);
    line(endX - side * 11, rayY - 5, endX, rayY, '#e8b86b');
    line(endX - side * 11, rayY + 5, endX, rayY, '#e8b86b');
  }
}

function drawGlobe(x, y, radius, lightLeft, rotationAngle, equatorTilt) {
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, fullCircle);
  context.clip();
  context.fillStyle = '#245789';
  context.fillRect(x-radius, y-radius, 2*radius, 2*radius);
  drawTerrain(x, y, radius, rotationAngle, equatorTilt);
  context.translate(x, y);
  context.rotate(rotationAngle);
  if (equatorTilt === null) {
    for (const fraction of [.32, .6, .84]) {
      context.beginPath();
      context.arc(0, 0, radius*fraction, 0, fullCircle);
      context.strokeStyle = '#b3d4f037';
      context.lineWidth = 1.3;
      context.stroke();
    }
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const angle = degrees * Math.PI / 180;
      line(0, 0, Math.cos(angle) * radius, Math.sin(angle) * radius, '#b3d4f037', 1.3);
    }
    circle(0, 0, 4, '#e4f2ff');
  } else {
    context.rotate(equatorTilt);
    for (const offset of [-.58, 0, .58]) {
      line(-radius, radius*offset, radius, radius*offset, offset === 0 ? '#b3d4f080' : '#b3d4f045', offset === 0 ? 2 : 1.5);
    }
    for (const scale of [.35, .7]) {
      context.beginPath();
      context.ellipse(0, 0, radius*scale, radius, 0, 0, fullCircle);
      context.strokeStyle = '#b3d4f037';
      context.stroke();
    }
  }
  context.restore();
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, fullCircle);
  context.clip();
  context.fillStyle = '#162740c4';
  context.fillRect(lightLeft ? x : x-radius, y-radius, radius, radius*2);
  line(x, y-radius, x, y+radius, '#b5c2d36a', 1.6);
  context.restore();
  context.beginPath();
  context.arc(x, y, radius, 0, fullCircle);
  context.strokeStyle = '#9ac0ec';
  context.lineWidth = 2;
  context.stroke();
}

function drawDay(hour) {
  const x = 528;
  const y = 233;
  const radius = 139;
  const angle = (hour - 12) / 24 * fullCircle;
  drawSun(127, y, x, radius);
  drawGlobe(x, y, radius, true, -angle, null);
  label('ДЕНЬ', x-68, y+89, '#a9d5ff', 17);
  label('НОЧЬ', x+68, y+89, '#aebfd7', 17);
  const dotX = x - Math.cos(angle)*radius*.905;
  const dotY = y + Math.sin(angle)*radius*.905;
  circle(dotX, dotY, 13, '#ffda8e44');
  circle(dotX, dotY, 6, '#ffdf91');
  label('Дубай', dotX, dotY < y - radius * .55 ? dotY + 22 : dotY - 23, '#ffeab2', 22);
  label('Вид с Северного полюса', x, 414, '#b4c3d9', 20);
}

function drawSeasons() {
  const june = month === 'june';
  const x = june ? 528 : 292;
  const y = 232;
  const radius = 114;
  drawSun(june ? 127 : 693, y, x, radius);
  drawGlobe(x, y, radius, june, 0, -tilt);
  const dx = Math.sin(tilt)*169;
  const dy = Math.cos(tilt)*169;
  context.setLineDash([7, 7]);
  line(x, y-158, x, y+158, '#90a5c5', 1.5);
  context.setLineDash([]);
  line(x-dx, y-dy, x+dx, y+dy, '#d9e7fc', 2.5);
  label('Север', x-dx-9, y-dy-17, '#dbe7f7', 22);
  label('Юг', x+dx+6, y+dy+15, '#dbe7f7', 22);
  label('23,5°', x+24, y-139, '#ffda8e', 21, 'left');
}

function draw() {
  if (!context) return;
  context.fillStyle = '#0b1529';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < 65; index += 1) {
    context.fillStyle = index % 6 ? '#314564' : '#7186a6';
    const x = (17 + index * 137) % 820;
    const y = (29 + index * index * 47) % 470;
    context.fillRect(x, y, 2, 2);
  }
  if (model === 'day') drawDay(Number(rotation.value));
  else drawSeasons();
}

function updateDay() {
  const hour = Number(rotation.value);
  const minutes = Math.round(hour * 60) % 1440;
  const time = [Math.floor(minutes / 60), minutes % 60].map((value) => String(value).padStart(2, '0')).join(':');
  const phase = hour === 6 ? 'рассвет' : hour === 18 ? 'закат' : hour > 6 && hour < 18 ? 'день' : 'ночь';
  byId('clock').textContent = time;
  byId('day-state').textContent = `В Дубае ${phase}.`;
  rotation.setAttribute('aria-valuetext', `${time}, ${phase}`);
  draw();
}
rotation.addEventListener('input', updateDay);

const cityData = {
  june: { moscow: ['Лето', 17.3], sydney: ['Зима', 9.9] },
  december: { moscow: ['Зима', 7.0], sydney: ['Лето', 14.4] }
};
function updateSeasons() {
  for (const [city, [season, hours]] of Object.entries(cityData[month])) {
    const label = hours.toFixed(1).replace('.', ',');
    byId(city).textContent = `${season} · ≈ ${label} ч света`;
    byId(`${city}-bar`).style.width = `${hours / 24 * 100}%`;
  }
  canvas.setAttribute('aria-label', month === 'june'
    ? 'В июне Северное полушарие наклонено к Солнцу.'
    : 'В декабре Южное полушарие наклонено к Солнцу.');
  draw();
}
for (const button of document.querySelectorAll('[data-model]')) {
  button.addEventListener('click', () => {
    model = button.dataset.model;
    selectButtons('[data-model]', 'model', model);
    byId('day-pane').hidden = model !== 'day';
    byId('seasons-pane').hidden = model !== 'seasons';
    if (model === 'day') {
      canvas.setAttribute('aria-label', 'Солнце слева освещает половину Земли, вид со стороны Северного полюса.');
      updateDay();
    } else {
      updateSeasons();
    }
  });
}
for (const button of document.querySelectorAll('[data-month]')) {
  button.addEventListener('click', () => {
    month = button.dataset.month;
    selectButtons('[data-month]', 'month', month);
    updateSeasons();
  });
}

const questions = [
  {
    title: 'Почему в Дубае наступает ночь?',
    options: ['Земля поворачивается, и Дубай оказывается на тёмной стороне.', 'Солнце перестаёт светить до утра.', 'Земля уходит на другую сторону орбиты.'],
    correct: 0,
    hint: 'Поверни Землю в первой модели. Что меняет положение Дубая за одни сутки?',
    explanation: 'Верно. Вращение Земли переводит город с освещённой стороны на тёмную.'
  },
  {
    title: 'Если в июне в Москве лето, какое время года в Сиднее?',
    options: ['Тоже лето.', 'Зима.', 'Осень.'],
    correct: 1,
    hint: 'Города в разных полушариях. Посмотри, какое из них наклонено к Солнцу в июне.',
    explanation: 'Верно. В июне к Солнцу наклонено Северное полушарие, а Сидней находится в Южном.'
  },
  {
    title: 'Почему меняются времена года?',
    options: ['Из-за тени Луны.', 'Земля раз в сутки отворачивается от Солнца.', 'Земля движется вокруг Солнца, а её ось наклонена.'],
    correct: 2,
    hint: 'Сравни июнь и декабрь на модели. Куда направлена ось? Какое полушарие наклонено к Солнцу?',
    explanation: 'Верно. Из-за наклона оси в течение года меняются длина дня и высота Солнца над горизонтом.'
  },
  {
    title: 'Что означает зимнее солнцестояние для Москвы?',
    options: ['Наступает самый короткий световой день года.', 'День и ночь длятся поровну.', 'Наступает самый длинный световой день года.'],
    correct: 0,
    hint: 'Включи декабрь на модели. В какой месяц московская полоска от восхода до заката короче?',
    explanation: 'Верно. В Москве в этот день меньше всего времени от восхода до заката. В Сиднее в это же время самый длинный световой день.'
  }
];
const heading = byId('question');
const choices = byId('choices');
const feedback = byId('feedback');
const next = byId('next');
let questionIndex = 0;

function renderQuestion(moveFocus = false) {
  const question = questions[questionIndex];
  const finished = !question;
  const lastQuestion = questionIndex === questions.length - 1;
  byId('progress').textContent = finished ? `${questions.length} из ${questions.length} пройдено` : `Вопрос ${questionIndex + 1} из ${questions.length}`;
  heading.textContent = question?.title ?? 'Урок пройден';
  feedback.textContent = finished ? 'Объясни своими словами, какое движение Земли даёт сутки, а какое вместе с наклоном оси даёт смену сезонов.' : '';
  next.hidden = !finished;
  next.textContent = finished ? 'Пройти ещё раз' : lastQuestion ? 'Завершить' : 'Следующий вопрос';
  choices.replaceChildren();
  question?.options.forEach((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    button.textContent = option;
    button.addEventListener('click', () => {
      const correct = index === question.correct;
      for (const choice of choices.children) {
        delete choice.dataset.result;
        choice.disabled = correct;
      }
      button.dataset.result = correct ? 'right' : 'wrong';
      feedback.textContent = correct ? question.explanation : question.hint;
      next.hidden = !correct;
      if (correct) next.focus();
    });
    choices.append(button);
  });
  if (moveFocus) heading.focus();
}
next.addEventListener('click', () => {
  questionIndex = questionIndex === questions.length ? 0 : questionIndex + 1;
  renderQuestion(true);
});

updateDay();
renderQuestion();

const beamCanvas = byId('beam-diagram');
const beamPen = beamCanvas.getContext('2d');
const windowChoices = {
  low: {height:218, explanation:'Луч упёрся в пол, не дойдя до комнаты. Попробуй поднять окно.'},
  middle: {height:159, explanation:'Луч дошёл до дальней стены, но оказался ниже метки. Как поднять точку попадания?'},
  high: {height:112, explanation:'Попал! При одинаковом направлении света высокое окно подняло весь путь луча.'}
};

function paintBeam(selected) {
  if (!beamPen) return;
  const pen = beamPen;
  const entrance = 161;
  const farWall = 732;
  const floor = 273;
  const target = 215;
  const slope = (target - windowChoices.high.height) / (farWall - entrance);
  const windowHeight = selected ? windowChoices[selected].height : null;
  const stone = pen.createLinearGradient(0, 50, 0, 300);
  stone.addColorStop(0, '#766658');
  stone.addColorStop(1, '#403c40');
  pen.clearRect(0, 0, beamCanvas.width, beamCanvas.height);
  pen.fillStyle = '#0b1529';
  pen.fillRect(0, 0, 880, 350);
  pen.fillStyle = '#111d31';
  pen.fillRect(161, 96, 571, 177);
  pen.fillStyle = '#1c2b40';
  pen.fillRect(612, 96, 120, 177);
  pen.fillStyle = stone;
  pen.fillRect(143, 73, 608, 23);
  pen.fillRect(143, 273, 608, 20);
  pen.fillRect(732, 73, 19, 220);
  pen.fillRect(143, 84, 18, 204);
  pen.font = '600 20px system-ui';
  pen.fillStyle = '#bacde9';
  pen.fillText('Вход', 128, 57);
  pen.fillText('Дальняя комната', 584, 57);
  pen.fillStyle = '#9ca8ba';
  for (const choice of Object.values(windowChoices)) {
    pen.fillRect(142, choice.height - 5, 20, 10);
  }
  pen.fillStyle = '#bd9469';
  pen.fillRect(farWall - 8, target - 16, 8, 32);
  if (!selected) return;
  const rayEnd = Math.min(farWall - 3, entrance + (floor - windowHeight) / slope);
  const rayY = windowHeight + (rayEnd - entrance) * slope;
  pen.fillStyle = '#ffecc8';
  pen.fillRect(143, windowHeight - 5, 18, 10);
  pen.save();
  pen.strokeStyle = '#fadd9f';
  pen.shadowColor = '#ffc263';
  pen.shadowBlur = 18;
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(30, windowHeight - (entrance - 30) * slope);
  pen.lineTo(rayEnd, rayY);
  pen.stroke();
  pen.fillStyle = '#fff0c3';
  pen.beginPath();
  pen.arc(rayEnd, rayY, 6, 0, fullCircle);
  pen.fill();
  pen.restore();
}

for (const button of document.querySelectorAll('[data-window]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.window;
    selectButtons('[data-window]', 'window', choice);
    const explanation = windowChoices[choice].explanation;
    paintBeam(choice);
    byId('beam-feedback').textContent = explanation;
    beamCanvas.setAttribute('aria-label', explanation);
  });
}
paintBeam(null);

const beamAngle = byId('beam-angle');
const beamPaper = document.querySelector('.beam-paper');
function showBeamAngle() {
  const angle = Number(beamAngle.value);
  const footprint = 1 / Math.sin(angle * Math.PI / 180);
  byId('beam-angle-value').textContent = angle + '°';
  beamPaper.style.setProperty('--stretch', String(footprint));
  beamPaper.style.setProperty('--intensity', String(.35 + .65 / footprint));
  const amount = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }).format(footprint);
  byId('beam-angle-result').textContent = angle === 90
    ? 'Луч падает прямо. Пятно самое маленькое и яркое.'
    : 'Пятно занимает в ' + amount + ' раза больше площади, чем при прямом свете.';
}
beamAngle.addEventListener('input', showBeamAngle);
showBeamAngle();

document.querySelector('[data-continuation]').addEventListener('click', () => {
  const current = byId('audio-pane').hidden ? video : audio;
  current.currentTime = 100.016;
  current.play().catch(() => {});
});
