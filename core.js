// Functions shared by the browser and the Node regression tests.
const Arab = ((lessons) => {
  const clean = () => ({
    schema: 'ruang-arab/1', active: lessons[0].id, step: 0,
    saved: [], seen: [], scores: {}, missed: [],
  });
  const keys = new Set(lessons.flatMap(l => l.cards.map((_, i) => l.id + ':' + i)));
  const lesson = id => lessons.find(l => l.id === id);
  function decode(raw) {
    if (typeof raw !== 'string' || raw.length > 65536) throw Error('Ukuran tidak valid');
    const data = JSON.parse(raw);
    const valid = records => Array.isArray(records) &&
      records.every(key => keys.has(key)) && new Set(records).size === records.length;
    const selected = lesson(data?.active);
    if (data?.schema !== clean().schema || !selected ||
        !Number.isInteger(data.step) || data.step < 0 || data.step >= selected.cards.length ||
        !valid(data.saved) || !valid(data.seen) || !valid(data.missed) ||
        !data.scores || typeof data.scores !== 'object' || Array.isArray(data.scores) ||
        !Object.entries(data.scores).every(([key, n]) => lesson(key) && Number.isInteger(n) && n >= 0 && n <= 5))
      throw Error('Format bukan cadangan Ruang Arab v1');
    return { schema: data.schema, active: data.active, step: data.step,
      saved: data.saved, seen: data.seen, scores: {...data.scores}, missed: data.missed };
  }
  function shuffled(items, random = Math.random) {
    const result = [...items];
    for (let n = items.length - 1; n > 0; n--) {
      const i = Math.floor(random() * (n + 1));
      [result[i], result[n]] = [result[n], result[i]];
    }
    return result;
  }
  function quiz(chapter, random = Math.random) {
    const { cards, scenario, arrange } = chapter;
    const [prompt, caseIndex, ...rest] = scenario;
    const [meaning, words, sentenceIndex] = arrange;
    const indices = cards.map((_, i) => i);
    const targets = shuffled(indices.filter(i => ![caseIndex, sentenceIndex].includes(i)), random);
    const questions = targets.slice(0, 3).map((i, position) => {
      const distractors = shuffled(indices.filter(d => d !== i), random).slice(0, 3);
      const reverse = position === 1;
      return { kind: reverse ? 'arab' : 'meaning', prompt: cards[i][reverse ? 2 : 0], answer: i,
        options: shuffled([i, ...distractors], random) };
    });
    questions.push({ kind: 'context', prompt, answer: caseIndex, options: shuffled([caseIndex, ...rest], random) });
    // Do not display a solved arrangement, even if the RNG returns one.
    const tiles = shuffled(words, random);
    if (tiles.join(' ') === words.join(' ')) tiles.push(tiles.shift());
    questions.push({ kind: 'order', prompt: meaning, answer: sentenceIndex, words, tiles });
    return questions;
  }
  function grade(question, choice) {
    return question.kind === 'order' ? Array.isArray(choice) && choice.join(' ') === question.words.join(' ')
      : choice === question.answer;
  }
  function record(state, chapter, attempts) {
    if (attempts.length !== 5) throw Error('Kuis belum selesai');
    const missed = new Set(state.missed);
    for (const a of attempts) {
      const key = chapter.id + ':' + a.answer;
      if (a.correct) missed.delete(key);
      else missed.add(key);
    }
    state.missed = [...missed];
    const score = attempts.filter(a => a.correct).length;
    state.scores[chapter.id] = Math.max(state.scores[chapter.id] ?? 0, score);
    return score;
  }
  return { clean, decode, lesson, quiz, grade, record };
})(typeof module === 'undefined' ? lessons : require('./lessons.js'));
if (typeof module !== 'undefined') module.exports = Arab;
