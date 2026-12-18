'use strict';
(() => {
const $ = id => document.getElementById(id);
const main = $('belajar'), prefs = $('prefs'), key = 'ruang-arab.v1';
const icons = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  chat: '<path d="M7 17l-4 3v-6a8 8 0 0 1 7-11h4a8 8 0 0 1 0 16H9Z"/><path d="M8 9h8m-8 4h5"/>',
  cup: '<path d="M3 8h13v5a6.5 6.5 0 0 1-13 0ZM16 9h2a3 3 0 0 1 0 6h-2M6 4V2m4 2V2M2 22h16"/>',
  pin: '<path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  bag: '<path d="M4 8h16l1 13H3ZM8 10V6a4 4 0 0 1 8 0v4"/>',
  play: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  bookmark: '<path d="M6 4q0-2 2-2h8q2 0 2 2v17l-6-4-6 4Z"/>',
  left: '<path d="M14 6l-6 6 6 6"/>', right: '<path d="M10 6l6 6-6 6"/>',
  forward: '<path d="M3 12h17m-6-6 6 6-6 6"/>', check: '<path d="M4 12l5 5L20 6"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
};
const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[id]}</svg>`;
const arabic = text => `<bdi lang="ar" dir="rtl">${text}</bdi>`;
const pad = n => String(n).padStart(2, '0');
function warn(message) {
  $('warning').textContent = message;
  $('warning').hidden = !message;
}
let state = Arab.clean(), protect = false;
try {
  const raw = localStorage.getItem(key);
  if (raw !== null) state = Arab.decode(raw);
} catch {
  protect = true;
  warn('Progres tidak bisa dibaca. Data lama tidak ditimpa. Unduh progres sesi ini sebelum keluar atau pulihkan cadangan lewat Pengaturan.');
}
function save() {
  if (protect) return;
  try {
    localStorage.setItem(key, JSON.stringify(state));
    warn('');
  } catch { warn('Penyimpanan tidak tersedia. Unduh cadangan sebelum menutup halaman.'); }
}

let page = 'study', playing = false, fade, pending, currentQuiz;
const selected = { ar: '', id: '' };
function notify(message, active = false) {
  clearTimeout(fade);
  playing = active;
  const visible = prefs.open ? $('audio-status') : $('notice');
  visible.textContent = message;
  visible.hidden = !message;
  if (message && !active && !prefs.open) fade = setTimeout(() => { $('notice').hidden = true; }, 5000);
  for (const b of document.querySelectorAll('[data-action=speak], [data-action=test]')) {
    b.classList.toggle('playing', active && b === sounding);
  }
}
const speech = voicePlayer(window.speechSynthesis, window.SpeechSynthesisUtterance, notify);
const clips = clipPlayer(window.Audio, notify);
const useDevice = () => $('audio-source').value === 'device';
let sounding;
function stopAudio() {
  speech.stop();
  clips.stop();
}
// MMS strips these two forms' only distinguishing Arabic vowel mark.
function audioUnderReview(language, chapter, index) {
  return language === 'ar' && chapter === 'kenalan' && (index === 0 || index === 1);
}
function say(button, language, chapter, index) {
  if (audioUnderReview(language, chapter, index)) {
    return notify('Pelafalan Arab untuk kartu ini sedang diperiksa.');
  }
  if (playing && sounding === button) return stopAudio();
  stopAudio();
  sounding = button;
  const rate = Number($('rate').value);
  if (useDevice()) {
    const card = Arab.lesson(chapter).cards[index];
    const text = language === 'ar' ? card[0] : card[2].split(' (')[0];
    speech.play(text, language, selected[language], rate);
  } else clips.play(language, chapter, index, rate);
}
function voiceSettings() {
  const zone = $('voices');
  zone.replaceChildren();
  zone.hidden = !useDevice();
  $('audio-help').textContent = useDevice()
    ? 'Suara perangkat mungkin tidak tersedia. Suara daring dapat mengirim teks kartu ke penyedia suara.'
    : 'MP3 diputar dari situs ini, tanpa layanan pembaca teks saat belajar.';
  if (zone.hidden) return;
  for (const [code, title] of [['ar', 'Arab'], ['id', 'Indonesia']]) {
    const options = speech.list(code);
    const label = document.createElement('label');
    label.htmlFor = code;
    label.textContent = 'Bahasa ' + title;
    const picker = document.createElement('select');
    picker.id = code;
    for (const voice of options) {
      picker.add(new Option(voice.name + ' · ' + voice.lang + (voice.localService ? ' · lokal' : ' · daring'), voice.voiceURI));
    }
    if (!options.length) picker.add(new Option(speech.available ? 'Belum tersedia' : 'Tidak didukung', ''));
    picker.disabled = !options.length;
    if (options.some(v => v.voiceURI === selected[code])) picker.value = selected[code];
    else selected[code] = '';
    picker.onchange = () => { stopAudio(); notify(''); selected[code] = picker.value; };
    zone.append(label, picker);
  }
}
$('audio-source').onchange = () => { stopAudio(); notify(''); voiceSettings(); };
$('rate').onchange = () => { stopAudio(); notify(''); };
window.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (prefs.open && useDevice()) voiceSettings(); });
const active = () => Arab.lesson(state.active);
const current = () => state.active + ':' + state.step;
function sidebar() {
  const passed = lessons.filter(l => state.scores[l.id] >= 4).length;
  return `<aside id="bab" tabindex="-1">
    <div class="row"><h2>Daftar bab</h2><span class="count">${passed}/${lessons.length} lulus</span></div>
    <progress max="${lessons.length}" value="${passed}" aria-label="Bab lulus"></progress>
    ${lessons.map((l, n) => {
      const score = state.scores[l.id];
      const seen = l.cards.filter((_, i) => state.seen.includes(l.id + ':' + i)).length;
      return `<button class="chapter" data-action="select" data-id="${l.id}" ${l.id === state.active ? 'aria-current="step"' : ''}>
        <span class="symbol">${icon(l.icon)}</span><span>${l.title}<small>Bab ${pad(n+1)} · ${score == null ? seen ? seen + '/' + l.cards.length + ' kartu' : l.cards.length + ' kartu' : 'Kuis ' + score + '/5'}</small></span>
        ${icon(score >= 4 ? 'check' : 'right')}</button>`;
    }).join('')}
    <p class="hint">Jawab minimal 4 dari 5 soal untuk lulus tiap bab.</p>
  </aside>`;
}
function title(l) {
  return `<div class="row"><small class="eyebrow">Bab ${pad(lessons.indexOf(l) + 1)} · Pemula</small>
    <a href="#bab" class="mobile-link">${icon('list')} Semua bab</a></div>
    <h1>${l.title}</h1><p>${l.goal}</p>`;
}
function study() {
  const l = active(), i = state.step, [phrase, latin, translation, tip] = l.cards[i];
  const saved = state.saved.includes(current());
  const arabicAudioPending = audioUnderReview('ar', l.id, i);
  if (!state.seen.includes(current())) { state.seen.push(current()); save(); }
  return `<section>${title(l)}
    <article class="flash">
      <div class="row"><span>Kartu ${pad(i+1)} / ${pad(l.cards.length)}</span>
        <button class="round save" data-action="bookmark" aria-label="Simpan kartu" title="Simpan kartu" aria-pressed="${saved}">${icon('bookmark')}</button></div>
      <div class="phrase ${phrase.length > 20 ? 'phrase-long' : ''}">${arabic(phrase)}</div>
      <div class="latin">${latin}</div>
      <div class="translation">${translation}</div>
      <div class="audio">
        <button class="listen" data-action="speak" data-lang="ar" aria-label="Dengar dalam bahasa Arab"${arabicAudioPending ? ' disabled aria-describedby="audio-pending"' : ''}>${icon('play')} Arab</button>
        <button class="listen" data-action="speak" data-lang="id" aria-label="Dengar dalam bahasa Indonesia">${icon('play')} Indonesia</button>
      </div>
    </article>
    <div class="navigation">
      <button class="round" aria-label="Kartu sebelumnya" data-action="back" ${i === 0 ? 'disabled' : ''}>${icon('left')}</button>
      <div class="dots">${l.cards.map((_, ix) => `<button data-action="jump" data-index="${ix}" aria-label="Kartu ${ix+1}" ${ix === i ? 'aria-current="true"' : ''}></button>`).join('')}</div>
      <button class="round" aria-label="Kartu berikutnya" data-action="next" ${i === l.cards.length - 1 ? 'disabled' : ''}>${icon('right')}</button>
    </div>
    <div class="tip"><span>${icon('sun')}</span><p>${tip}</p></div>
    <button class="solid wide" data-action="quiz">Mulai kuis ${icon('forward')}</button>
    ${arabicAudioPending ? '<small class="footnote" id="audio-pending">Pelafalan Arab untuk kartu ini sedang diperiksa. Audio Indonesia tetap tersedia.</small>'
      : '<small class="footnote">Tersedia audio Arab dan Indonesia. Ubah kecepatan atau sumber audio di Pengaturan.</small>'}
    </section>${sidebar()}`;
}
function collection() {
  function entries(keys, empty) {
    return keys.length ? keys.map(k => {
      const [id, pos] = k.split(':'), l = Arab.lesson(id), [ar, latin, idText] = l.cards[pos];
      return `<button class="entry" data-action="open" data-id="${id}" data-index="${pos}">
        <span><small>${l.title}</small>${idText}<small>${latin}</small></span>${arabic(ar)}${icon('right')}</button>`;
    }).join('') : `<p class="empty">${empty}</p>`;
  }
  return `<section class="library"><h1>Koleksi saya</h1>
    <h2>Perlu diulang · ${state.missed.length}</h2>
    ${entries(state.missed, 'Jawaban yang keliru akan muncul di sini setelah kuis selesai.')}
    <h2>Kartu tersimpan · ${state.saved.length}</h2>
    ${entries(state.saved, 'Ketuk ikon penanda di pojok kartu untuk menyimpannya.')}
    <button class="line" data-action="study">Kembali belajar</button></section>`;
}
function quizView() {
  const l = active(), q = currentQuiz, item = q.items[q.results.length];
  if (!item) {
    const total = q.results.filter(a => a.correct).length;
    const next = lessons[lessons.indexOf(l) + 1];
    return `<section>${title(l)}<div class="quizbox"><h2>${total}/5 benar · ${total >= 4 ? 'Lulus!' : 'Yuk, coba lagi'}</h2>
      <p>Nilai terbaik: ${state.scores[l.id]}/5. ${total < 5 ? 'Lihat kartu yang perlu diulang di Koleksi.' : 'Semua jawabanmu tepat.'}</p>
      ${q.results.filter(r => !r.correct).map(r => `<button class="entry" data-action="open" data-id="${l.id}" data-index="${r.answer}">${l.cards[r.answer][2]}${arabic(l.cards[r.answer][0])}${icon('right')}</button>`).join('')}
      <div class="actions"><button class="line" data-action="quiz">Ulangi kuis</button>
        ${next && total >= 4 ? `<button class="solid" data-action="select" data-id="${next.id}">Bab berikutnya</button>` : '<button class="solid" data-action="study">Kembali ke kartu</button>'}
      </div></div></section>${sidebar()}`;
  }
  const done = q.feedback !== null, order = item.kind === 'order';
  const question = { arab: 'Pilih ungkapan Arabnya', meaning: 'Apa artinya?', context: 'Pilih jawaban yang sesuai', order: 'Susun kata dari kanan ke kiri' }[item.kind];
  const options = order ? `
      <div class="sentence" dir="rtl" lang="ar">${q.indices.map(i => item.tiles[i]).join(' ') || '…'}</div>
      <div class="tiles" dir="rtl">${item.tiles.map((w, ix) => `<button data-action="tile" data-index="${ix}" class="line" ${done || q.indices.includes(ix) ? 'disabled' : ''}>${arabic(w)}</button>`).join('')}</div>
      ${done ? '' : `<div class="actions"><button class="line" data-action="undo" ${!q.indices.length ? 'disabled' : ''}>Urungkan</button><button class="solid" data-action="check" ${q.indices.length !== item.words.length ? 'disabled' : ''}>Periksa</button></div>`}`
    : item.options.map(idx => `<button class="option ${done ? idx === item.answer ? 'right' : q.choice === idx ? 'wrong' : '' : ''}" data-action="answer" data-index="${idx}" ${done ? 'disabled' : ''}>
        ${item.kind === 'meaning' ? l.cards[idx][2] : arabic(l.cards[idx][0])}</button>`).join('');
  const [ar, latin, meaning, tip] = l.cards[item.answer];
  return `<section><div class="row"><small class="eyebrow">Kuis · ${l.title}</small><button class="link" data-action="study">Keluar</button></div>
    <div class="quizbox"><small>Soal ${q.results.length + 1} / 5</small>
      <progress max="5" value="${q.results.length + 1}" aria-label="Soal"></progress>
      <h2>${question}</h2><div class="prompt">${item.kind === 'meaning' ? arabic(item.prompt) : item.prompt}</div>
      ${options}
      ${done ? `<div class="feedback" role="status"><strong>${q.feedback ? 'Benar!' : 'Belum tepat.'}</strong>
        ${arabic(ar)}<p>${latin} · ${meaning}</p><p>${tip}</p></div>
        <button class="solid wide" data-action="advance">${q.results.length === 4 ? 'Lihat hasil' : 'Lanjut'} ${icon('forward')}</button>` : ''}
    </div></section>${sidebar()}`;
}
function render(scroll = false) {
  stopAudio();
  $('notice').hidden = true;
  $('study').setAttribute('aria-current', page !== 'collection' ? 'page' : 'false');
  $('collection').setAttribute('aria-current', page === 'collection' ? 'page' : 'false');
  main.innerHTML = page === 'quiz' ? quizView() : page === 'collection' ? collection() : study();
  if (scroll) {
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}
function launch(id, n = 0) {
  page = 'study';
  state.active = id;
  state.step = n;
  save();
  render(true);
}
function answer(value) {
  const q = currentQuiz;
  if (q.feedback !== null) return;
  q.choice = value;
  q.feedback = Arab.grade(q.items[q.results.length], value);
  render();
  main.querySelector('[data-action=advance]').focus();
}
function confirmChange(next, message) {
  pending = next;
  $('confirmation').textContent = message;
  $('confirm').hidden = false;
  $('confirm').querySelector('button').focus();
}
function cancel() {
  pending = null;
  $('confirm').hidden = true;
}
function backup() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'ruang-arab-' + new Date().toISOString().slice(0, 10) + '.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
let request = 0;
$('file').onchange = async event => {
  cancel();
  const id = ++request;
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 65536) throw Error();
    const imported = Arab.decode(await file.text());
    if (id !== request || !prefs.open) return;
    $('data-status').textContent = '';
    confirmChange(imported, 'Ganti progres saat ini dengan cadangan berisi ' + imported.saved.length + ' kartu tersimpan dan ' + Object.keys(imported.scores).length + ' nilai kuis?');
  } catch {
    if (id === request) $('data-status').textContent = 'Cadangan tidak valid atau lebih dari 64 KB. Progres tidak berubah.';
  }
};
prefs.onclose = () => { request++; cancel(); stopAudio(); };
window.addEventListener('pagehide', stopAudio);
document.addEventListener('click', event => {
  const b = event.target.closest('[data-action]');
  if (!b || b.disabled) return;
  event.preventDefault();
  const {action, id, index, lang} = b.dataset;
  const i = Number(index), q = currentQuiz, l = active();
  switch (action) {
    case 'study': page = 'study'; render(true); break;
    case 'collection': page = 'collection'; render(true); break;
    case 'select': launch(id, id === state.active ? state.step : 0); break;
    case 'open': launch(id, i); break;
    case 'jump': case 'next': case 'back': {
      const step = action === 'jump' ? i : state.step + (action === 'next' ? 1 : -1);
      if (step < 0 || step >= l.cards.length) break;
      state.step = step; save(); render();
      if (event.detail === 0) main.querySelector(`[data-action=jump][data-index="${step}"]`).focus();
      break;
    }
    case 'bookmark': {
      const k = current(), exists = state.saved.includes(k);
      state.saved = exists ? state.saved.filter(s => s !== k) : [...state.saved, k];
      save();
      b.setAttribute('aria-pressed', String(!exists));
      break;
    }
    case 'speak': say(b, lang, l.id, state.step); break;
    case 'test': say(b, lang, 'salam', 3); break;
    case 'quiz':
      currentQuiz = { items: Arab.quiz(l), indices: [], feedback: null, results: [] };
      page = 'quiz'; render(true); break;
    case 'tile': if (!q.indices.includes(i)) q.indices.push(i); render(); break;
    case 'undo': q.indices.pop(); render(); break;
    case 'check': answer(q.indices.map(n => q.items[q.results.length].tiles[n])); break;
    case 'answer': answer(i); break;
    case 'advance':
      q.results.push({ answer: q.items[q.results.length].answer, correct: q.feedback });
      q.indices = []; q.feedback = null;
      if (q.results.length === q.items.length) { Arab.record(state, l, q.results); save(); }
      render(true); break;
    case 'settings':
      stopAudio(); $('notice').hidden = true;
      $('data-status').textContent = ''; $('audio-status').textContent = '';
      voiceSettings(); prefs.showModal(); break;
    case 'close': prefs.close(); break;
    case 'backup': backup(); break;
    case 'import': request++; cancel(); $('file').click(); break;
    case 'reset':
      request++; $('data-status').textContent = '';
      confirmChange(Arab.clean(), 'Hapus nilai, riwayat, dan koleksi di browser ini? Unduh cadangan dahulu jika ingin menyimpannya.'); break;
    case 'cancel': cancel(); break;
    case 'accept':
      if (pending) { state = pending; protect = false; save(); prefs.close(); page = 'study'; render(true); }
      break;
  }
});
render();
})();
