let me = null, links = [], buddy = null, stamp = '';
const node = (tag, text, cls = '') => { const x = document.createElement(tag); x.textContent = text; x.className = cls; return x; };
const button = (text, action, cls) => { const b = node('button', text, cls); b.type = 'button'; b.onclick = action; return b; };
const fail = error => error && say('Ошибка: ' + error.message);

function person(p, ...actions) {
  const row = node('div', '', 'person'), pic = node('div', '', 'pic'), a = p.avatar || '';
  if (a.startsWith(SUPABASE_URL + '/storage/v1/object/public/avatars/' + p.id + '/')) { const i = new Image(); i.src = a; i.alt = ''; pic.append(i); }
  else pic.textContent = a.startsWith('emoji:') ? a.slice(6) : '🌍';
  const info = node('span', p.name || 'Без имени');
  info.append(node('small', p.username ? ' @' + p.username : ''));
  row.append(pic, info, ...actions);
  return row;
}

async function refresh() {
  if (!me) return;
  const { data, error } = await db.from('friendships').select();
  if (error) return fail(error);
  links = data;
  const ids = links.map(l => l.from_id === me ? l.to_id : l.from_id);
  const { data: people, error: e2 } = await db.rpc('get_people', { ids });
  if (e2) return fail(e2);
  let incoming = 0;
  $('friends').replaceChildren(...people.map(p => {
    const l = links.find(x => x.from_id === p.id || x.to_id === p.id);
    const remove = button('✕', async () => {
      fail((await db.from('friendships').delete().match({ from_id: l.from_id, to_id: l.to_id })).error);
      if (buddy?.id === p.id) { buddy = null; $('chat').hidden = true; }
      refresh();
    });
    remove.title = 'Убрать';
    if (l.accepted) return person(p, button('💬 Чат', () => openChat(p), 'main'), remove);
    if (l.from_id === me) return person(p, node('small', 'заявка отправлена'), remove);
    incoming++;
    return person(p, button('Принять', async () => {
      fail((await db.from('friendships').update({ accepted: true }).match({ from_id: p.id, to_id: me })).error);
      refresh();
    }, 'main'), remove);
  }));
  if (!people.length) $('friends').textContent = 'Пока никого. Найдите друга по юзернейму.';
  $('bFriends').textContent = incoming ? `Друзья (${incoming})` : 'Друзья';
}

let wait;
$('find').oninput = () => {
  clearTimeout(wait);
  wait = setTimeout(async () => {
    const q = $('find').value.trim().replace(/^@/, '').toLowerCase();
    if (q.length < 3) return $('results').replaceChildren();
    const { data, error } = await db.rpc('search_users', { q });
    if (error) return fail(error);
    $('results').replaceChildren(...data.map(p => person(p, links.some(l => l.from_id === p.id || l.to_id === p.id) ? node('small', 'уже в списке') : button('+ В друзья', async e => {
      const { error } = await db.from('friendships').insert({ from_id: me, to_id: p.id });
      if (error) return fail(error);
      e.target.disabled = true; e.target.textContent = 'Отправлено';
      refresh();
    }))));
    if (!data.length) $('results').textContent = 'Никого не нашлось.';
  }, 300);
};

async function openChat(p) {
  buddy = p; stamp = '';
  $('log').replaceChildren();
  const { data } = await db.from('profiles').select('about, places').eq('id', p.id).maybeSingle();
  if (buddy !== p) return;
  const mine = placeList();
  const places = (data?.places || []).map(x => mine.includes(x) ? '🤝 ' + x : '📍 ' + x).join(' · ');
  $('buddy').replaceChildren(person(p), node('div', data?.about || ''), node('small', places ? 'Где бывал (🤝 — были оба): ' + places : ''));
  $('chat').hidden = false;
  await messages();
  $('chat').scrollIntoView({ behavior: 'smooth' });
}

async function messages() {
  const p = buddy;
  if (!p || !me) return;
  const { data, error } = await db.from('messages').select()
    .or(`and(from_id.eq.${me},to_id.eq.${p.id}),and(from_id.eq.${p.id},to_id.eq.${me})`)
    .order('id', { ascending: false }).limit(100);
  const last = String(data?.[0]?.id);
  if (error || buddy !== p || last === stamp) return;
  stamp = last;
  $('log').replaceChildren(...data.reverse().map(m => {
    const cls = m.from_id === me ? 'mine' : '';
    if (!m.body.startsWith('📍 ')) return node('div', m.body, cls);
    return button(m.body + ' — открыть погоду', () => { tab('Weather'); byName(m.body.slice(3).split(',')[0]); }, cls);
  }));
  $('log').scrollTop = $('log').scrollHeight;
}

async function send(body) {
  if (!buddy) return false;
  const { error } = await db.from('messages').insert({ to_id: buddy.id, body });
  fail(error);
  if (!error) await messages();
  return !error;
}
$('sendMsg').onsubmit = async e => {
  e.preventDefault();
  const body = $('text').value.trim();
  if (body && await send(body)) $('text').value = '';
};
$('share').onclick = () => current ? send('📍 ' + current) : say('Сначала откройте погоду какого-нибудь города.');

$('bFriends').onclick = () => { tab('Friends'); refresh(); };
db?.auth.onAuthStateChange((event, session) => {
  const next = session?.user.id || null;
  if (next === me) return;
  me = next; links = []; buddy = null;
  for (const id of ['friends', 'results', 'log', 'buddy']) $(id).replaceChildren();
  $('chat').hidden = true; $('find').value = ''; $('bFriends').textContent = 'Друзья';
  $('social').hidden = !me; $('guest').hidden = !!me;
  setTimeout(refresh);
});
setInterval(() => { if (!document.hidden && !$('tabFriends').hidden) messages(); }, 4000);
setInterval(() => { if (!document.hidden) refresh(); }, 30000);
