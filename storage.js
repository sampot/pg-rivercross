// 最高分持久化：PG.kv 為權威（宿主注入）；localStorage 僅作輕量臨時緩存／離線退化。
const ls = () => (typeof localStorage !== "undefined" ? localStorage : null);

function parseBest(raw) {
  try {
    const parsed = raw == null ? null : JSON.parse(raw);
    if (parsed && typeof parsed.score === "number") {
      return { score: parsed.score, level: parsed.level || 1 };
    }
  } catch {
    /* */
  }
  return null;
}

/** @returns {Promise<{score: number, level: number}>} */
export async function loadBest(key, kv) {
  try {
    if (kv) {
      const best = parseBest(await kv.get(key));
      if (best) return best;
    }
  } catch {
    /* fall through to cache */
  }
  const s = ls();
  if (s) {
    const cached = parseBest(s.getItem(key));
    if (cached) return cached;
  }
  return { score: 0, level: 1 };
}

/** @returns {Promise<void>} never rejects */
export async function saveBest(key, best, kv) {
  const payload = JSON.stringify(best);
  try {
    if (kv) {
      await kv.put(key, payload);
      return;
    }
  } catch {
    /* fall through to cache */
  }
  const s = ls();
  if (s) {
    try {
      s.setItem(key, payload);
    } catch {
      /* */
    }
  }
}
