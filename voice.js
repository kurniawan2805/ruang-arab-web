// Never let the browser silently substitute a voice from an unrelated language.
function voicePlayer(engine, Utterance, tell, scheduler = globalThis) {
  let active = null, token = 0, timer;
  const available = !!engine && typeof engine.getVoices === 'function' && !!Utterance;
  function list(language) {
    if (!available) return [];
    const parts = tag => String(tag).toLowerCase().replace('_', '-');
    const pref = language === 'ar' ? 'ar-sa' : 'id-id';
    const matches = tag => parts(tag).split('-')[0] === language ||
      (language === 'id' && parts(tag).split('-')[0] === 'in');
    const weight = v => (v.localService ? 4 : 0) + (parts(v.lang) === pref ? 2 : 0) + Number(!!v.default);
    try {
      return engine.getVoices().filter(v => matches(v.lang)).sort((a, b) => weight(b) - weight(a));
    } catch { return []; }
  }
  function stop() {
    token++;
    scheduler.clearTimeout(timer);
    if (active) {
      active = null;
      try { engine.cancel(); } catch { /* disposed browser engine */ }
      tell('', false);
    }
  }
  function play(text, language, name, rate = 1) {
    stop();
    const label = language === 'ar' ? 'Arab' : 'Indonesia';
    if (!available) return tell('Browser ini tidak mendukung pembacaan suara.', false);
    const voices = list(language);
    const voice = name ? voices.find(v => v.voiceURI === name) : voices[0];
    if (!voice) return tell('Suara ' + label + ' belum tersedia. Cek pengaturan suara perangkat, lalu coba lagi.', false);
    const current = ++token;
    const finish = message => {
      if (current !== token) return;
      token++;
      scheduler.clearTimeout(timer);
      active = null;
      tell(message, false);
    };
    try {
      const u = new Utterance(text);
      let started = false;
      active = u;
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = rate;
      u.onstart = () => {
        started = true;
        if (current === token) tell('Membaca dengan ' + voice.name + '…', true);
      };
      u.onend = () => finish(started ? 'Pembacaan selesai · ' + voice.name : 'Browser tidak mengonfirmasi awal pembacaan.');
      u.onerror = e => finish('Suara ' + label + ' gagal diputar (' + (e.error || 'error') + '). Coba suara lain.');
      tell('Menyiapkan suara ' + label + '…', true);
      timer = scheduler.setTimeout(() => {
        if (current !== token) return;
        stop();
        tell('Suara tidak merespons. Coba lagi atau ganti suara.', false);
      }, 20000);
      engine.speak(u);
    } catch { finish('Gagal memulai audio. Cek pengaturan suara di browser.'); }
  }
  return { list, play, stop, available };
}
if (typeof module !== 'undefined') module.exports = voicePlayer;
