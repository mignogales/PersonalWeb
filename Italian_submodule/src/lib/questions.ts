import verbs from "../data/verbs.json";
import type { Mode, PracticeItem, ProgressState, VerbEntry } from "../types";

export const verbBank = verbs as VerbEntry[];

const frequencyWeightByVerb = new Map(
  verbBank.map((verb) => [verb.id, frequencyWeightForRank(verb.frequencyRank)]),
);

export const allItems: PracticeItem[] = verbBank.flatMap((verb) =>
  verb.forms.map((form, index) => ({
    tense: form.tense,
    person: form.person,
    genderNumber: form.genderNumber,
    accepted: form.accepted,
    id: `${verb.id}:${form.tense}:${form.person}:${form.genderNumber ?? "plain"}:${index}`,
    verbId: verb.id,
    lemma: verb.lemma,
    english: verb.english,
    irregular: verb.irregular,
  })),
);

export const tenseOptions = Array.from(new Set(allItems.map((item) => item.tense))).sort();

export function buildQueue(
  mode: Mode,
  progress: ProgressState,
  tense?: string,
  dailyTenses: string[] = tenseOptions,
): PracticeItem[] {
  const now = Date.now();
  let candidates = allItems;

  if (mode === "daily") candidates = filterByTenses(candidates, dailyTenses);
  if (mode === "irregular") candidates = candidates.filter((item) => item.irregular);
  if (mode === "tense" && tense) candidates = candidates.filter((item) => item.tense === tense);
  if (mode === "weakness") {
    candidates = candidates.filter((item) => {
      const form = progress.forms[item.id];
      if (!form) return false;
      const accuracy = form.attempts === 0 ? 1 : form.correct / form.attempts;
      return form.attempts > 0 && (accuracy < 0.75 || form.mastery < 60 || Date.parse(form.dueAt) <= now);
    });
  }

  return buildWeightedQueue(candidates, mode === "daily" ? 20 : 30, mode !== "weakness", (item) => {
    const form = progress.forms[item.id];
    // Unseen forms are due, with the default weakness and freshness scores.
    if (!form) return 40 + 18 + 25;
    const isDue = Date.parse(form.dueAt) <= now ? 40 : 0;
    const weakness = form.attempts ? (1 - form.correct / form.attempts) * 55 : 18;
    const freshness = form.lastPracticed ? Math.min(25, (now - Date.parse(form.lastPracticed)) / 86_400_000) : 25;
    return isDue + weakness + freshness;
  });
}

export function fallbackQueue(mode: Mode, tense?: string, dailyTenses: string[] = tenseOptions): PracticeItem[] {
  let candidates = allItems;
  if (mode === "daily") candidates = filterByTenses(candidates, dailyTenses);
  if (mode === "irregular") candidates = candidates.filter((item) => item.irregular);
  if (mode === "tense" && tense) candidates = candidates.filter((item) => item.tense === tense);
  return buildWeightedQueue(candidates, mode === "daily" ? 20 : 30, mode !== "weakness");
}

function filterByTenses(items: PracticeItem[], selectedTenses: string[]): PracticeItem[] {
  if (selectedTenses === tenseOptions) return items;
  const selected = new Set(selectedTenses);
  return items.filter((item) => selected.has(item.tense));
}

function buildWeightedQueue(
  candidates: PracticeItem[],
  limit: number,
  useFrequency: boolean,
  learningPriority: (item: PracticeItem) => number = () => 0,
): PracticeItem[] {
  const byVerb = new Map<string, PracticeItem[]>();

  for (const item of candidates) {
    const forms = byVerb.get(item.verbId);
    if (forms) forms.push(item);
    else byVerb.set(item.verbId, [item]);
  }

  const needExtras = byVerb.size < limit;
  const rankedVerbs = Array.from(byVerb.entries())
    .map(([verbId, forms]) => {
      // Only the best form per verb is used in a normal round.
      let best = forms[0], priority = 0, high = -Infinity;
      for (const item of forms) {
        const weight = learningPriority(item);
        const score = weight / 18 + gumbelNoise();
        if (score > high) {
          best = item;
          priority = weight;
          high = score;
        }
      }
      const frequencyWeight = useFrequency ? (frequencyWeightByVerb.get(verbId) ?? 0.25) : 1;

      return {
        best,
        remaining: needExtras ? forms.filter(item => item !== best) : [],
        score: priority / 25 + Math.log(frequencyWeight) + gumbelNoise(),
      };
    })
    .sort((a, b) => b.score - a.score);

  const selected = rankedVerbs.slice(0, limit).map(({ best }) => best);
  if (selected.length >= limit) return selected;

  const extras = rankedVerbs
    .flatMap(({ remaining }) => remaining)
    .map((item) => ({
      item,
      score:
        learningPriority(item) / 25 +
        Math.log(useFrequency ? (frequencyWeightByVerb.get(item.verbId) ?? 0.25) : 1) +
        gumbelNoise(),
    }))
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);

  return [...selected, ...extras].slice(0, limit);
}

export function frequencyWeightForRank(rank?: number): number {
  if (rank === undefined) return 0.25;
  if (rank <= 25) return 40;
  if (rank <= 75) return 18;
  if (rank <= 150) return 8;
  if (rank <= 250) return 3.5;
  return 2;
}

function gumbelNoise(): number {
  const uniform = Math.min(1 - Number.EPSILON, Math.max(Number.EPSILON, Math.random()));
  return -Math.log(-Math.log(uniform));
}
