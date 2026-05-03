import type {
  AiAnalysisResult,
  AlliterationHit,
  DynamicsScore,
  Paragraph,
  SensoryHits,
} from '../types/domain';
import { current } from '../utils/dataItem';

// === Сенсорика ===
const SENSORY_KEYWORDS: Record<keyof Omit<SensoryHits, 'total'>, string[]> = {
  sight: ['увидел', 'увидела', 'видел', 'видела', 'смотрел', 'смотрела', 'заметил', 'заметила', 'разглядел', 'разглядела', 'свет', 'тень', 'блеск'],
  hearing: ['услышал', 'услышала', 'слышал', 'слышала', 'звук', 'голос', 'шум', 'тишина', 'грохот', 'шорох'],
  smell: ['запах', 'вонь', 'аромат', 'пахло', 'пахнет', 'учуял', 'учуяла'],
  taste: ['вкус', 'сладкий', 'горький', 'кислый', 'солёный', 'распробовал', 'распробовала'],
  touch: ['почувствовал', 'почувствовала', 'тёплый', 'холодный', 'мягкий', 'жёсткий', 'влажный', 'сухой', 'кожа', 'прикоснулся', 'прикоснулась'],
};

const countOccurrences = (text: string, words: string[]): number => {
  const lower = text.toLowerCase();
  let n = 0;
  for (const w of words) {
    const re = new RegExp(`\\b${w}\\b`, 'g');
    n += (lower.match(re) ?? []).length;
  }
  return n;
};

const analyzeSensory = (text: string): SensoryHits => {
  const sight = countOccurrences(text, SENSORY_KEYWORDS.sight);
  const hearing = countOccurrences(text, SENSORY_KEYWORDS.hearing);
  const smell = countOccurrences(text, SENSORY_KEYWORDS.smell);
  const taste = countOccurrences(text, SENSORY_KEYWORDS.taste);
  const touch = countOccurrences(text, SENSORY_KEYWORDS.touch);
  return { sight, hearing, smell, taste, touch, total: sight + hearing + smell + taste + touch };
};

// === Аллитерация ===
const RU_CONSONANTS = 'бвгджзйклмнпрстфхцчшщ';

const analyzeAlliteration = (paragraphs: Paragraph[]): AlliterationHit[] => {
  const hits: AlliterationHit[] = [];
  for (const p of paragraphs) {
    const text = current(p.content, '');
    const sentences = text.split(/[.!?…]+/);
    for (const sentence of sentences) {
      const words = sentence.toLowerCase().match(/[а-яё]+/g) ?? [];
      if (words.length < 4) continue;
      const counts = new Map<string, number>();
      for (const w of words) {
        const first = w[0];
        if (RU_CONSONANTS.includes(first)) {
          counts.set(first, (counts.get(first) ?? 0) + 1);
        }
      }
      for (const [c, n] of counts) {
        if (n >= 4) {
          hits.push({
            paragraphId: p.id,
            consonant: c,
            count: n,
            excerpt: sentence.trim().slice(0, 120),
          });
        }
      }
    }
  }
  return hits;
};

// === Динамика: соотношение глаголов / прилагательных, время ===
const VERB_SUFFIXES = ['л', 'ла', 'ло', 'ли', 'ть', 'ться', 'ет', 'ут', 'ит', 'ят', 'ал', 'ил', 'ел'];
const ADJ_SUFFIXES = ['ый', 'ий', 'ой', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие'];
const PAST_SUFFIXES = ['л', 'ла', 'ло', 'ли', 'ал', 'ил', 'ел', 'ыл'];
const PRESENT_SUFFIXES = ['ет', 'ут', 'ит', 'ят', 'ешь', 'ите', 'ишь', 'ете'];

const endsWithAny = (word: string, suffixes: string[]): boolean =>
  suffixes.some((s) => word.endsWith(s));

const analyzeDynamics = (text: string): DynamicsScore => {
  const words = text.toLowerCase().match(/[а-яё]+/g) ?? [];
  if (words.length === 0) {
    return { verbsRatio: 0, adjectivesRatio: 0, tense: 'unknown' };
  }
  let verbs = 0;
  let adjectives = 0;
  let pastVerbs = 0;
  let presentVerbs = 0;
  for (const w of words) {
    if (w.length < 3) continue;
    const isVerb = endsWithAny(w, VERB_SUFFIXES);
    const isAdj = endsWithAny(w, ADJ_SUFFIXES);
    if (isVerb) {
      verbs++;
      if (endsWithAny(w, PAST_SUFFIXES)) pastVerbs++;
      else if (endsWithAny(w, PRESENT_SUFFIXES)) presentVerbs++;
    } else if (isAdj) {
      adjectives++;
    }
  }
  let tense: DynamicsScore['tense'] = 'unknown';
  if (pastVerbs + presentVerbs > 0) {
    const total = pastVerbs + presentVerbs;
    if (pastVerbs / total > 0.7) tense = 'past';
    else if (presentVerbs / total > 0.7) tense = 'present';
    else tense = 'mixed';
  }
  return {
    verbsRatio: verbs / words.length,
    adjectivesRatio: adjectives / words.length,
    tense,
  };
};

export const analyzeShot = (paragraphs: Paragraph[]): AiAnalysisResult => {
  const text = paragraphs
    .filter((p) => !current(p.isDeleted, false))
    .map((p) => current(p.content, ''))
    .join('\n');
  return {
    generatedAt: Date.now(),
    sensory: analyzeSensory(text),
    alliteration: analyzeAlliteration(paragraphs),
    dynamics: analyzeDynamics(text),
  };
};
