// Use one static asset per language/card. Relative URLs also work under a project subpath.
function clipPath(language, lessonId, index) {
  if (!['ar', 'id'].includes(language) || typeof lessonId !== 'string' ||
      !/^[a-z]+$/.test(lessonId) || !Number.isSafeInteger(index) || index < 0) {
    throw new TypeError('Kunci audio tidak valid');
  }
  return './audio/' + language + '/' + lessonId + '-' + index + '.mp3';
}

function clipPlayer(AudioClass, tell, scheduler = globalThis) {
  let current;
  function detach({audio, listeners, timer}) {
    scheduler.clearTimeout(timer);
    for (const [type, fn] of Object.entries(listeners)) audio.removeEventListener(type, fn);
    try {
      audio.pause();
      // Release the request and decoder when leaving a card or switching languages.
      audio.removeAttribute('src');
      audio.load();
    } catch { /* no active media resource */ }
  }
  function stop() {
    if (!current) return;
    const old = current;
    current = null;
    detach(old);
    tell('', false);
  }
  function play(language, lessonId, index, rate = 1) {
    stop();
    const label = language === 'ar' ? 'Arab' : 'Indonesia';
    if (typeof AudioClass !== 'function') return tell('Browser ini tidak mendukung pemutar audio.', false);
    const src = clipPath(language, lessonId, index);
    let audio;
    try { audio = new AudioClass(); }
    catch { return tell('Pemutar audio tidak bisa dimulai di browser ini.', false); }
    const track = current = {audio, listeners: {}, timer: undefined, started: false};
    const isCurrent = () => current === track;
    function finish(message) {
      if (!isCurrent()) return;
      current = null;
      detach(track);
      tell(message, false);
    }
    function fail(err) {
      const code = audio.error?.code;
      const next = ' Kamu bisa mencoba suara perangkat di Pengaturan.';
      if (err?.name === 'NotAllowedError') return finish('Browser memblokir pemutaran. Ketuk tombol audio lagi.');
      if (code === 2 || err?.name === 'NetworkError') return finish('Audio ' + label + ' tidak selesai dimuat. Cek koneksi dan coba lagi.' + next);
      if (code === 3) return finish('File audio ' + label + ' rusak atau formatnya tidak didukung.' + next);
      if (code === 1) return finish('Pemuatan audio ' + label + ' dibatalkan. Ketuk lagi untuk mencoba.');
      return finish('File audio ' + label + ' belum bisa diputar. File mungkin belum tersedia, gagal dimuat, atau tidak didukung.' + next);
    }
    function buffering() {
      if (!isCurrent()) return;
      if (track.timer !== undefined) return;
      track.timer = scheduler.setTimeout(() => finish('Audio terlalu lama dimuat. Cek koneksi, lalu coba lagi.'), 15000);
    }
    track.listeners = {
      playing() {
        if (!isCurrent()) return;
        scheduler.clearTimeout(track.timer);
        track.timer = undefined;
        track.started = true;
        tell('Memutar audio ' + label + '…', true);
      },
      waiting: buffering,
      ended: () => finish(track.started ? 'Audio ' + label + ' selesai.' : 'Browser tidak mengonfirmasi awal pemutaran.'),
      error: fail,
    };
    try {
      for (const [type, fn] of Object.entries(track.listeners)) audio.addEventListener(type, fn);
      audio.playbackRate = rate;
      audio.src = src;
      tell('Memuat audio ' + label + '…', true);
      buffering();
      // Call play directly from the click handler: waiting for a fetch can lose mobile user activation.
      Promise.resolve(audio.play()).catch(fail);
    } catch (err) { fail(err); }
  }
  return { play, stop };
}
if (typeof module !== 'undefined') module.exports = {clipPath, clipPlayer};
