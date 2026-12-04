function normalize(value) {
  return value.toLowerCase().replaceAll("ё", "е").replace(/[^а-яa-z0-9]+/g, " ").trim();
}

const stop = new Set(["что", "такое", "как", "если", "когда", "это", "чем", "можно", "который", "нужно",
  "для", "со", "почему", "чтобы", "расскажи", "объясни", "могут", "меня", "мне", "деньги", "могу", "сколько"]);
const words = (value) => normalize(value).split(" ").filter((word) => word.length >= 3 && !stop.has(word));
const sameRoot = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));

export function createConceptSearch(concepts) {
  const index = concepts.map((concept) => ({
    concept,
    keys: [concept.title, ...concept.aliases].map((alias) => ({ name: normalize(alias), words: words(alias) })),
  }));

  return function searchConcepts(query, limit = 4) {
    const normalized = normalize(query);
    const terms = words(query);
    if (!terms.length) return [];

    return index.map(({ concept, keys }) => {
      const score = Math.max(0, ...keys.map(({ name, words: tokens }) => {
        if (normalized === name) return 18;
        const leading = tokens.length > 0 && sameRoot(tokens[0], terms[0]) ? 2 : 0;
        if (name && ` ${normalized} `.includes(` ${name} `)) return 7 + tokens.length * 3 + leading;
        const matches = tokens.filter((token) => terms.some((term) => sameRoot(token, term))).length;
        return matches >= 2 ? matches * 3 + leading : matches && (terms.length === 1 || tokens.length === 1) ? 2 + leading : 0;
      }));
      return { concept, score };
    }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score)
      .slice(0, limit).map(({ concept }) => concept);
  }
}
