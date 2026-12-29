const $ = id => document.getElementById(id);
const say = t => $('msg').textContent = t;
const db = SUPABASE_KEY.startsWith('sb_') || SUPABASE_KEY.startsWith('eyJ') ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
let user = null, avatar = 'emoji:🌍', current = '';

const sky = c => c === 0 ? 'Ясно' : c <= 3 ? 'Облачно' : c <= 48 ? 'Туман' : c <= 67 ? 'Дождь' : c <= 77 ? 'Снег' : c <= 82 ? 'Ливень' : c <= 86 ? 'Снегопад' : 'Гроза';
const dirs = ['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'];

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Сервис погоды не отвечает');
  return r.json();
}

$('search').onsubmit = async e => {
  e.preventDefault();
  try {
    const d = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=5&language=ru&name=' + encodeURIComponent($('city').value));
    $('found').replaceChildren();
    say(d.results ? '' : 'Такое место не найдено. Проверьте название.');
    (d.results || []).forEach(p => {
      const b = document.createElement('button');
      b.textContent = [p.name, p.admin1, p.country].filter(Boolean).join(', ');
      b.onclick = () => { show(p.latitude, p.longitude, b.textContent); photo(p); };
      $('found').append(b);
    });
  } catch (err) { say(err.message); }
};

function tab(name) {
  for (const t of ['Weather', 'Profile']) {
    $('tab' + t).hidden = t !== name;
    $('b' + t).setAttribute('aria-selected', t === name);
  }
  say('');
}
$('bWeather').onclick = () => tab('Weather');
$('bProfile').onclick = () => tab('Profile');
$('more').onclick = () => {
  $('full').hidden = !$('full').hidden;
  $('more').textContent = $('full').hidden ? 'Подробнее' : 'Свернуть';
};

async function findPhoto(name) {
  const q = encodeURIComponent(`${name} skyline filetype:bitmap`);
  const d = await getJSON(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${q}&prop=imageinfo&iiprop=url|size&iiurlwidth=1600`);
  return Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index)
    .map(x => x.imageinfo[0]).find(i => i.width > i.height);
}

[['Москва','Moscow',55.75,37.62],['Токио','Tokyo',35.69,139.69],['Париж','Paris',48.85,2.35],['Нью-Йорк','New York City',40.71,-74.01]]
.forEach(([ru, en, lat, lon]) => {
  const b = document.createElement('button');
  b.textContent = ru;
  b.onclick = () => { show(lat, lon, ru); photo({ en }); };
  $('popular').append(b);
  findPhoto(en).then(i => { if (i) b.style.backgroundImage = `linear-gradient(transparent 40%, rgba(0,0,0,.65)), url("${i.thumburl}")`; }).catch(() => {});
});

let wanted = 0;
async function photo(p) {
  const mine = ++wanted;
  $('photo').style.backgroundImage = '';
  $('credit').hidden = true;
  try {
    const en = p.en || (await getJSON('https://geocoding-api.open-meteo.com/v1/get?language=en&id=' + p.id)).name;
    const img = await findPhoto(en);
    if (!img || mine !== wanted) return;
    $('photo').style.backgroundImage = `linear-gradient(transparent 30%, rgba(0,0,0,.75)), url("${img.thumburl}")`;
    $('credit').href = img.descriptionurl;
    $('credit').hidden = false;
  } catch {}
}

async function show(lat, lon, title) {
  try {
    const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,precipitation,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_sum&wind_speed_unit=ms&timezone=auto`);
    const c = d.current;
    current = title;
    $('place').textContent = title;
    $('temp').textContent = Math.round(c.temperature_2m) + '°';
    $('desc').textContent = `${sky(c.weather_code)}, ощущается как ${Math.round(c.apparent_temperature)}°`;
    $('arrow').style.transform = `rotate(${c.wind_direction_10m + 180}deg)`;
    $('details').innerText = `Ветер ${c.wind_speed_10m} м/с (${dirs[Math.round(c.wind_direction_10m / 45) % 8]})\nПорывы ${c.wind_gusts_10m} м/с\nВлажность ${c.relative_humidity_2m}%\nДавление ${Math.round(c.surface_pressure * 0.750062)} мм рт. ст.\nОсадки ${c.precipitation} мм`;
    const t = d.daily;
    $('days').replaceChildren();
    t.time.forEach((day, i) => {
      const row = $('days').insertRow();
      [new Date(day + 'T12:00').toLocaleDateString('ru', {weekday:'short', day:'numeric', month:'short'}),
       sky(t.weather_code[i]),
       `${Math.round(t.temperature_2m_min[i])}…${Math.round(t.temperature_2m_max[i])}°`,
       `${t.wind_speed_10m_max[i]} м/с`,
       `${t.precipitation_sum[i]} мм`].forEach(v => row.insertCell().textContent = v);
    });
    $('weather').hidden = false;
    $('weather').scrollIntoView({ behavior: 'smooth' });
  } catch (err) { say(err.message); }
}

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
  const { error } = await db.from('profiles').upsert({ id: user.id, name: $('name').value, about: $('about').value, avatar, places });
  say(error ? 'Не удалось сохранить: ' + error.message : 'Профиль сохранён.');
}
$('save').onclick = save;
$('logout').onclick = () => db.auth.signOut();
$('visited').onclick = () => {
  if (!user) { tab('Profile'); return say('Войдите в профиль, чтобы отмечать места.'); }
  const list = $('places').value.split('\n').filter(Boolean);
  if (!list.includes(current)) list.push(current);
  $('places').value = list.join('\n');
  save();
};

async function load() {
  const { data, error } = await db.from('profiles').select().eq('id', user.id).maybeSingle();
  if (error) { $('save').disabled = true; return say('Профиль не загрузился: ' + error.message); }
  $('save').disabled = false;
  $('name').value = data?.name || '';
  $('about').value = data?.about || '';
  $('places').value = (data?.places || []).join('\n');
  const saved = data?.avatar || '';
  const own = saved.startsWith(SUPABASE_URL + '/storage/v1/object/public/avatars/' + user.id + '/');
  avatar = own || saved.startsWith('emoji:') ? saved : 'emoji:🌍';
  drawAvatar();
}
db?.auth.onAuthStateChange((event, session) => {
  const next = session?.user || null;
  const changed = next?.id !== user?.id;
  user = next;
  $('login').hidden = !!user;
  $('profile').hidden = !user;
  if (user && changed) setTimeout(load);
});
