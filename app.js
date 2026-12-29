const $ = id => document.getElementById(id);
let hide;
const say = t => { $('msg').textContent = t; clearTimeout(hide); hide = setTimeout(() => $('msg').textContent = '', 4000); };
const db = SUPABASE_KEY.startsWith('sb_') || SUPABASE_KEY.startsWith('eyJ') ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
let user = null, avatar = 'emoji:🌍', current = '';

const sky = c => c === 0 ? 'Ясно' : c <= 3 ? 'Облачно' : c <= 48 ? 'Туман' : c <= 67 ? 'Дождь' : c <= 77 ? 'Снег' : c <= 82 ? 'Ливень' : c <= 86 ? 'Снегопад' : 'Гроза';
const dirs = ['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'];

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Сервис погоды не отвечает');
  return r.json();
}

// Город: название, английское имя, широта, долгота, регион, статья с хорошим фото
const CITIES = [
 ['Москва','Moscow',55.75,37.62,'Европа','Saint Basil\'s Cathedral'],['Санкт-Петербург','Saint Petersburg',59.94,30.31,'Европа','Church of the Savior on Blood'],
 ['Париж','Paris',48.85,2.35,'Европа','Eiffel Tower'],['Лондон','London',51.51,-0.13,'Европа','Tower Bridge'],
 ['Рим','Rome',41.9,12.5,'Европа','Colosseum'],['Токио','Tokyo',35.69,139.69,'Азия','Tokyo Tower'],
 ['Дубай','Dubai',25.2,55.27,'Азия','Burj Khalifa'],['Стамбул','Istanbul',41.01,28.98,'Азия','Hagia Sophia'],
 ['Нью-Йорк','New York City',40.71,-74.01,'Америка','Manhattan'],['Рио-де-Жанейро','Rio de Janeiro',-22.91,-43.17,'Америка','Christ the Redeemer (statue)'],
 ['Сидней','Sydney',-33.87,151.21,'Другие','Sydney Opera House'],['Каир','Cairo',30.04,31.24,'Другие','Giza pyramid complex']
];
const NAMES = ('Торонто,Томск,Тольятти,Тбилиси,Тегеран,Тель-Авив,Тула,Тверь,Тюмень,Токио,Москва,Мадрид,Милан,Минск,Мюнхен,Мехико,Мумбаи,Берлин,Барселона,Бангкок,Брюссель,Буэнос-Айрес,Пекин,Прага,Париж,Пермь,Лондон,Лиссабон,Лос-Анджелес,Казань,Каир,Киев,Краснодар,Красноярск,Новосибирск,Нижний Новгород,Нью-Йорк,Сеул,Сидней,Стамбул,Сочи,Сингапур,Самара,Санкт-Петербург,Рим,Рига,Рио-де-Жанейро,Дубай,Дели,Дублин,Амстердам,Астана,Алматы,Афины,Вена,Варшава,Владивосток,Ванкувер,Екатеринбург,Ереван,Франкфурт-на-Майне,Гамбург,Гонконг,Женева,Иркутск,Калининград,Уфа,Челябинск,Омск,Осло,Хельсинки,Шанхай,Чикаго').split(',');

const badPhoto = /flag|coat|map|seal|logo|emblem|locat|\.svg/i;
async function wikiPhoto(title) {
  const d = await getJSON('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail|name&pithumbsize=1280&titles=' + encodeURIComponent(title));
  const p = Object.values(d.query?.pages || {})[0];
  if (!p?.thumbnail || badPhoto.test(p.pageimage)) return null;
  return { thumburl: p.thumbnail.source, descriptionurl: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.pageimage) };
}
const bg = (url) => `linear-gradient(transparent 35%, rgba(0,0,0,.75)), url("${url}")`;

function pick(name, lat, lon, en) { show(lat, lon, name); photo({ en }); }
async function geocode(q, count) {
  const d = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=${count}&language=ru&name=${encodeURIComponent(q)}`);
  return d.results || [];
}
const label = p => [p.name, p.admin1, p.country].filter(Boolean).join(', ');
function choose(p) { show(p.latitude, p.longitude, label(p)); photo(p); }
async function byName(name) {
  try {
    const [p] = await geocode(name, 1);
    p ? choose(p) : say('Такое место не найдено. Проверьте название.');
  } catch (err) { say(err.message); }
}
function option(text, action) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text;
  b.onclick = () => { $('city').value = text; $('found').replaceChildren(); say(''); action(); };
  $('found').append(b);
}
let timer, typed = 0;
$('city').oninput = () => {
  clearTimeout(timer);
  const q = $('city').value.trim(), mine = ++typed;
  $('found').replaceChildren();
  if (q.length < 2) return;
  const local = NAMES.filter(n => n.toLowerCase().startsWith(q.toLowerCase())).slice(0, 6);
  local.forEach(n => option(n, () => byName(n)));
  if (q.length < 3) return;
  timer = setTimeout(async () => {
    try {
      const found = await geocode(q, 5);
      if (mine === typed) found.filter(p => !local.includes(p.name)).forEach(p => option(label(p), () => choose(p)));
    } catch {}
  }, 300);
};
$('search').onsubmit = e => { e.preventDefault(); ++typed; clearTimeout(timer); $('found').replaceChildren(); say(''); byName($('city').value.trim()); };
document.addEventListener('click', e => { if (!$('search').contains(e.target)) $('found').replaceChildren(); });
function tab(name) {
  const run = () => {
  for (const t of ['Weather', 'Friends', 'Profile']) {
    $('tab' + t).hidden = t !== name;
    $('b' + t).setAttribute('aria-selected', t === name);
  }
  say('');
  };
  document.startViewTransition ? document.startViewTransition(run) : run();
}
$('bWeather').onclick = () => tab('Weather');
$('bProfile').onclick = () => tab('Profile');
$('more').onclick = () => {
  $('full').hidden = !$('full').hidden;
  $('more').textContent = $('full').hidden ? 'Подробнее' : 'Свернуть';
};

let slide = -1;
const slides = [];
function nextSlide() {
  if (!slides.length) return;
  slide = (slide + 1) % slides.length;
  slides.forEach((s, i) => s.classList.toggle('on', i === slide));
}
setInterval(nextSlide, 6000);

const cards = CITIES.map(([ru, en, lat, lon, region, article]) => {
  const b = document.createElement('button'), t = document.createElement('small'), n = document.createElement('span');
  n.textContent = ru; b.append(t, n);
  b.onclick = () => pick(ru, lat, lon, article);
  $('popular').append(b);
  wikiPhoto(article).then(i => {
    if (!i) return;
    b.style.backgroundImage = bg(i.thumburl);
    const s = document.createElement('div');
    s.style.backgroundImage = bg(i.thumburl);
    $('slides').append(s); slides.push(s);
    if (slides.length === 1) nextSlide();
  }).catch(() => {});
  return { b, t, region };
});
getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${CITIES.map(c => c[2])}&longitude=${CITIES.map(c => c[3])}&current=temperature_2m`)
  .then(d => d.forEach((x, i) => cards[i].t.textContent = Math.round(x.current.temperature_2m) + '°')).catch(() => {});
['Все','Европа','Азия','Америка','Другие'].forEach((name, i) => {
  const b = document.createElement('button');
  b.textContent = name; b.setAttribute('aria-pressed', !i);
  b.onclick = () => {
    [...$('filters').children].forEach(x => x.setAttribute('aria-pressed', x === b));
    cards.forEach(c => c.b.hidden = !!i && c.region !== name);
  };
  $('filters').append(b);
});

let wanted = 0;
async function photo(p) {
  const mine = ++wanted;
  $('photo').style.backgroundImage = '';
  $('credit').hidden = true;
  try {
    const en = p.en || (await getJSON('https://geocoding-api.open-meteo.com/v1/get?language=en&id=' + p.id)).name;
    const known = CITIES.find(c => c[1] === en);
    const img = await wikiPhoto(known ? known[5] : en) || (p.country_code ? await wikiPhoto(`${en}, ${p.country}`) : null);
    if (!img || mine !== wanted) return;
    $('photo').style.backgroundImage = bg(img.thumburl);
    $('credit').href = img.descriptionurl;
    $('credit').hidden = false;
  } catch {}
}

// Частицы летят по направлению и со скоростью ветра выбранного города
let speed = 3, angle = 0;
const cv = $('wind'), g = cv.getContext('2d');
const dots = Array.from({ length: 90 }, () => [Math.random(), Math.random()]);
function blow() {
  if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
  g.clearRect(0, 0, cv.width, cv.height);
  g.strokeStyle = '#ffffff40';
  const v = 0.6 + Math.min(speed, 25) * 0.4, dx = Math.cos(angle) * v, dy = Math.sin(angle) * v;
  for (const d of dots) {
    d[0] = (d[0] + dx / cv.width + 1) % 1; d[1] = (d[1] + dy / cv.height + 1) % 1;
    g.beginPath(); g.moveTo(d[0] * cv.width, d[1] * cv.height); g.lineTo(d[0] * cv.width - dx * 8, d[1] * cv.height - dy * 8); g.stroke();
  }
  requestAnimationFrame(blow);
}
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) blow();

const icon = c => c === 0 ? '☀️' : c <= 3 ? '⛅' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '❄️' : c <= 82 ? '🌧️' : c <= 86 ? '🌨️' : '⛈️';
const side = deg => dirs[Math.round(deg / 45) % 8];
const mm = hpa => Math.round(hpa * 0.750062);
function el(tag, cls, text) {
  const x = document.createElement(tag);
  x.className = cls; x.textContent = text;
  return x;
}
function tiles(list) {
  const box = el('div', 'tiles', '');
  list.forEach(([name, value]) => {
    const t = el('div', 'tile', name);
    t.append(el('b', '', value));
    box.append(t);
  });
  return box;
}

function showDay(d, i) {
  const t = d.daily, h = d.hourly, date = t.time[i];
  [...$('days').children].forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  const hours = el('div', '', '');
  hours.id = 'hours';
  h.time.forEach((time, k) => {
    if (!time.startsWith(date) || k % 2) return;
    const x = el('div', 'tile hour', time.slice(11));
    x.append(el('b', '', icon(h.weather_code[k])), el('b', '', Math.round(h.temperature_2m[k]) + '°'), el('small', '', Math.round(h.wind_speed_10m[k]) + ' м/с'));
    hours.append(x);
  });
  const panel = el('div', '', '');
  panel.append(
    el('h2', '', new Date(date + 'T12:00').toLocaleDateString('ru', { weekday: 'long', day: 'numeric', month: 'long' })),
    el('div', '', `${sky(t.weather_code[i])}, от ${Math.round(t.temperature_2m_min[i])}° до ${Math.round(t.temperature_2m_max[i])}°`),
    hours,
    tiles([
      ['💨 Ветер до', `${t.wind_speed_10m_max[i]} м/с ${side(t.wind_direction_10m_dominant[i])}`],
      ['🌬️ Порывы до', `${t.wind_gusts_10m_max[i]} м/с`],
      ['☔ Вероятность осадков', `${t.precipitation_probability_max[i] ?? '—'}%`],
      ['💧 Осадки', `${t.precipitation_sum[i]} мм`],
      ['🌅 Восход', t.sunrise[i].slice(11)],
      ['🌇 Закат', t.sunset[i].slice(11)],
      ['🕶️ УФ-индекс', String(t.uv_index_max[i] ?? '—')]
    ]));
  $('day').replaceChildren(panel);
}

async function show(lat, lon, title) {
  try {
    const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,precipitation,weather_code&hourly=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max&wind_speed_unit=ms&timezone=auto`);
    const c = d.current;
    current = title;
    speed = c.wind_speed_10m; angle = (c.wind_direction_10m + 90) * Math.PI / 180;
    $('place').textContent = title;
    $('temp').textContent = Math.round(c.temperature_2m) + '°';
    $('desc').textContent = `${sky(c.weather_code)}, ощущается как ${Math.round(c.apparent_temperature)}°`;
    $('arrow').style.transform = `rotate(${c.wind_direction_10m + 180}deg)`;
    $('details').className = 'tiles';
    $('details').replaceChildren(...tiles([
      ['💨 Ветер сейчас', `${c.wind_speed_10m} м/с ${side(c.wind_direction_10m)}`],
      ['🌬️ Порывы', `${c.wind_gusts_10m} м/с`],
      ['💧 Влажность', `${c.relative_humidity_2m}%`],
      ['🧭 Давление', `${mm(c.surface_pressure)} мм`],
      ['☔ Осадки', `${c.precipitation} мм`]
    ]).children);
    $('days').replaceChildren();
    d.daily.time.forEach((day, i) => {
      const x = el('button', '', new Date(day + 'T12:00').toLocaleDateString('ru', { weekday: 'short', day: 'numeric' }));
      x.append(el('span', '', icon(d.daily.weather_code[i])), el('b', '', Math.round(d.daily.temperature_2m_max[i]) + '°'));
      x.onclick = () => showDay(d, i);
      $('days').append(x);
    });
    showDay(d, 0);
    markVisited();
    $('weather').hidden = false;
    $('weather').scrollIntoView({ behavior: 'smooth' });
  } catch (err) { say(err.message); }
}

const placeList = () => $('places').value.split('\n').map(s => s.trim()).filter(Boolean);
function markVisited() {
  $('visited').textContent = user && placeList().includes(current) ? '✓ Вы здесь бывали' : 'Я здесь бывал';
}
function renderPlaces() {
  const list = placeList();
  $('count').textContent = list.length || '';
  $('chips').replaceChildren(...list.map(name => {
    const x = el('button', '', `📍 ${name} ✕`);
    x.title = 'Убрать из списка';
    x.onclick = () => setPlaces(placeList().filter(n => n !== name));
    return x;
  }));
  markVisited();
}
function setPlaces(list) {
  if ($('save').disabled) return say('Профиль не загрузился, обновите страницу.');
  $('places').value = list.join('\n');
  renderPlaces();
  return save();
}
function addPlace(name) {
  if (name && !placeList().includes(name)) return setPlaces([...placeList(), name]);
}
$('addPlace').onclick = () => { addPlace($('newPlace').value.trim()); $('newPlace').value = ''; };
$('newPlace').onkeydown = e => { if (e.key === 'Enter') $('addPlace').click(); };

function drawAvatar() {
  if (avatar.startsWith('emoji:')) $('ava').textContent = avatar.slice(6);
  else { const i = new Image(); i.src = avatar; i.alt = 'Аватар'; $('ava').replaceChildren(i); }
}
['🌍','🦊','🐼','🐧','🏔️','⛵'].forEach(x => {
  const b = document.createElement('button');
  b.textContent = x;
  b.onclick = () => { avatar = 'emoji:' + x; drawAvatar(); };
  $('presets').append(b);
});

const ready = () => db || (say('Профили заработают после настройки Supabase (см. README).'), false);

$('sendForm').onsubmit = async e => {
  e.preventDefault();
  if (!ready()) return;
  const button = e.target.querySelector('button');
  if (button.disabled) return;
  button.disabled = true;
  setTimeout(() => button.disabled = false, 60000);
  const { error } = await db.auth.signInWithOtp({ email: $('email').value });
  say(error ? 'Не удалось отправить код: ' + error.message : 'Код отправлен. Проверьте почту.');
  if (!error) $('codeForm').hidden = false;
};
$('codeForm').onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.verifyOtp({ email: $('email').value, token: $('code').value.trim(), type: 'email' });
  say(error ? 'Код неверный или устарел. Запросите новый.' : '');
};
$('file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  if (!['image/jpeg', 'image/png'].includes(f.type)) return say('Подходят только JPG и PNG.');
  if (f.size > 5 * 1024 * 1024) return say('Файл больше 5 МБ.');
  const path = user.id + '/avatar';
  const { error } = await db.storage.from('avatars').upload(path, f, { upsert: true, contentType: f.type });
  if (error) return say('Не удалось загрузить: ' + error.message);
  avatar = db.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?t=' + Date.now();
  drawAvatar();
  say('Картинка загружена. Сохраните профиль.');
};
async function save() {
  const places = $('places').value.split('\n').map(s => s.trim()).filter(Boolean);
  const { error } = await db.from('profiles').upsert({ id: user.id, username: $('username').value.trim().replace(/^@/, '').toLowerCase() || null, name: $('name').value, about: $('about').value, avatar, places });
  say(error ? error.code === '23505' ? 'Этот юзернейм уже занят.' : error.code === '23514' ? 'Проверьте поля: юзернейм — 5–32 знака, латиница, цифры и _, начинается с буквы.' : 'Не удалось сохранить: ' + error.message : 'Сохранено в вашем профиле ✓');
}
$('save').onclick = save;
$('logout').onclick = () => db.auth.signOut();
$('visited').onclick = async () => {
  if (!user) { tab('Profile'); return say('Войдите в профиль, чтобы отмечать места.'); }
  if (placeList().includes(current)) return say('Это место уже есть в профиле, в разделе «Где я бывал».');
  await addPlace(current);
};
async function load() {
  const { data, error } = await db.from('profiles').select().eq('id', user.id).maybeSingle();
  if (error) { $('save').disabled = true; return say('Профиль не загрузился: ' + error.message); }
  $('save').disabled = false;
  $('name').value = data?.name || '';
  $('username').value = data?.username || '';
  $('about').value = data?.about || '';
  $('places').value = (data?.places || []).join('\n');
  const saved = data?.avatar || '';
  const own = saved.startsWith(SUPABASE_URL + '/storage/v1/object/public/avatars/' + user.id + '/');
  avatar = own || saved.startsWith('emoji:') ? saved : 'emoji:🌍';
  drawAvatar();
  renderPlaces();
}
db?.auth.onAuthStateChange((event, session) => {
  const next = session?.user || null;
  const changed = next?.id !== user?.id;
  user = next;
  $('login').hidden = !!user;
  $('profile').hidden = !user;
  if (!user) { $('places').value = ''; renderPlaces(); }
  if (user && changed) setTimeout(load);
});
