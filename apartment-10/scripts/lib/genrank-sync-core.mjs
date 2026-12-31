const DATE = /^\d{4}-\d{2}-\d{2}$/;
const RESPONSE_STATUSES = new Set(["ok", "empty", "failed"]);

export class SyncError extends Error {
  constructor(code, message = code) {
    super(message);
    this.code = code;
  }
}

export function isWeek(value) {
  return typeof value === "string" && DATE.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function newestCompletedRun(payload, currentWeek) {
  if (!payload || !Array.isArray(payload.runs)) throw new SyncError("BAD_RUNS_RESPONSE");
  const completed = payload.runs.filter((run) => run && run.status === "completed" &&
    (run.scope == null || run.scope === "national") &&
    (run.language === "ko" || run.language === null) && isWeek(run.week_start));
  return completed.sort((a, b) => b.week_start.localeCompare(a.week_start))[0]?.week_start > currentWeek
    ? completed[0].week_start : null;
}

export function validateBulk(payload, requestedSlugs, targetWeek) {
  if (!payload || !Array.isArray(payload.results) || !Array.isArray(payload.missing) ||
      !Array.isArray(payload.unchanged)) throw new SyncError("BAD_BULK_RESPONSE");
  if (payload.missing.length || payload.unchanged.length || payload.results.length !== requestedSlugs.length) {
    throw new SyncError("INCOMPLETE_QUESTIONS");
  }
  const requested = new Set(requestedSlugs);
  const seen = new Set();
  for (const result of payload.results) {
    const slug = result?.question?.slug;
    if (!requested.has(slug) || seen.has(slug)) throw new SyncError("QUESTION_MISMATCH");
    seen.add(slug);
    if (result.week_start !== targetWeek || result.question.region_id != null ||
        result.question.status !== "active" || result.question.replaced_by) throw new SyncError("WEEK_OR_QUESTION_CHANGED");
    if (typeof result.question.id !== "string" || !result.question.id ||
        typeof result.question.text !== "string" || !result.question.text ||
        !Array.isArray(result.models) || !Array.isArray(result.responses) ||
        !Array.isArray(result.entities) || !Array.isArray(result.cells_4w?.cells) ||
        !isWeek(result.cells_4w.from_week) || !isWeek(result.cells_4w.to_week) ||
        result.cells_4w.to_week !== targetWeek || result.cells_4w.from_week > targetWeek ||
        (Date.parse(`${targetWeek}T00:00:00Z`) - Date.parse(`${result.cells_4w.from_week}T00:00:00Z`)) / 86400000 !== 21) {
      throw new SyncError("BAD_QUESTION_RESPONSE");
    }
    if (result.responses.some((response) => !RESPONSE_STATUSES.has(response.status) ||
        !Array.isArray(response.entities) || !Array.isArray(response.citations) ||
        (response.week_start != null && response.week_start !== targetWeek))) throw new SyncError("BAD_MODEL_RESPONSE");
    if (result.cells_4w.cells.some((cell) => !cell || typeof cell.entity_id !== "string" ||
        !Number.isSafeInteger(cell.mentions) || cell.mentions < 0 || typeof cell.model_id !== "string")) {
      throw new SyncError("BAD_CELLS");
    }
  }
  return payload.results;
}

export function makeFixture(result, mapping, selectRelatedInfoLink) {
  const valid = result.responses.filter((response) => response.status === "ok");
  const modelNames = new Map(result.models.map((model) => [model.model_id, model.name]));
  const entityNames = new Map(result.entities.map((entity) => [entity.id, entity.name]));
  const fourWeekMentions = new Map();
  for (const cell of result.cells_4w.cells) {
    fourWeekMentions.set(cell.entity_id, (fourWeekMentions.get(cell.entity_id) ?? 0) + cell.mentions);
  }
  const current = new Map();
  let firstSeen = 0;
  for (const response of valid) {
    const seen = new Set();
    for (const entity of response.entities) {
      const key = entity.id || entity.slug;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const candidate = current.get(key) ?? {
        id: key, name: entity.name, mentions: 0, firstSeen: firstSeen++, ranks: new Map(), citations: new Map(),
      };
      candidate.mentions += 1;
      candidate.ranks.set(response.model_id, entity.rank);
      for (const citation of response.citations) {
        if (citation.url && !candidate.citations.has(citation.url)) {
          candidate.citations.set(citation.url, {
            title: citation.title || citation.url, url: citation.url,
            modelName: modelNames.get(response.model_id) ?? response.model_id,
          });
        }
      }
      current.set(key, candidate);
    }
  }
  const weekly = [...current.values()]
    .sort((a, b) => b.mentions - a.mentions || a.firstSeen - b.firstSeen || a.name.localeCompare(b.name, "ko"))
    .slice(0, 3);
  const top = [...fourWeekMentions]
    .filter(([id, mentions]) => mentions > 0 && entityNames.has(id))
    .map(([id, mentions]) => ({ id, name: entityNames.get(id), mentions }))
    .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name, "ko") || a.id.localeCompare(b.id))
    .slice(0, 3);
  if (top.length !== 3 || new Set(top.map((item) => item.id)).size !== 3) {
    throw new SyncError("INCOMPLETE_TOP_THREE");
  }
  const recommendations = top.map((candidate, index) => {
    const thisWeek = current.get(candidate.id);
    const mentionCount = thisWeek?.mentions ?? 0;
    return {
      id: `genrank:${result.question.slug}:${candidate.id}`, rank: index + 1,
      name: candidate.name, kind: mapping.kind,
      note: `최근 4주 ${candidate.mentions}회 언급 · 이번 주 ${mentionCount}/${valid.length}개 유효 응답 언급`,
      mentionCount, validResponseCount: valid.length, fourWeekMentionCount: candidate.mentions,
      aiServices: result.models.map((model) => ({
        modelId: model.model_id, name: model.name, rank: thisWeek?.ranks.get(model.model_id) ?? null,
        mentioned: thisWeek?.ranks.has(model.model_id) ?? false,
      })),
      citations: [...(thisWeek?.citations.values() ?? [])],
      relatedLink: selectRelatedInfoLink({
        name: candidate.name, targetType: mapping.targetType,
        weekStart: result.week_start, responses: result.responses,
      }),
    };
  });
  const citations = new Map();
  for (const response of valid) {
    for (const citation of response.citations) {
      if (citation.url && !citations.has(citation.url)) citations.set(citation.url, {
        title: citation.title || citation.url, url: citation.url,
        modelName: modelNames.get(response.model_id) ?? response.model_id,
      });
    }
  }
  return {
    itemId: mapping.itemId, question: result.question.text, questionSlug: result.question.slug,
    sourceLabel: "GenRank API 원본 응답 · 전체 층 자체 집계 (공식 종합 순위 아님)",
    measuredAt: result.week_start, periodStart: result.cells_4w.from_week,
    periodEnd: result.cells_4w.to_week, region: "ko / national",
    detailUrl: `https://www.genrank.com/ko-kr/q/${result.question.slug}`,
    validResponseCount: valid.length,
    weeklyRecommendations: weekly.map((item) => ({ id: item.id, name: item.name, mentionCount: item.mentions })),
    aiServiceResults: result.responses.map((response) => ({
      modelId: response.model_id, name: modelNames.get(response.model_id) ?? response.model_id,
      status: response.status,
      recommendations: response.entities.slice(0, 5).map((entity) => ({ name: entity.name, rank: entity.rank })),
    })),
    citations: [...citations.values()],
    aggregationNote: "기본 TOP 3은 최근 4주 cells_4w.cells를 entity_id별로 합산하고 0회는 제외했습니다. 동률은 브랜드명 가나다순, 그다음 entity_id 오름차순입니다. 공식 종합 순위가 아닙니다.",
    recommendations,
  };
}

export function sanitizedResponses(result) {
  return result.responses.map((response) => ({
    model_id: response.model_id, status: response.status,
    measured_at: response.measured_at ?? null,
    entities: response.entities, citations: response.citations,
  }));
}

export function quotaRemaining(headers) {
  const parse = (name) => {
    const value = headers.get(name);
    return value !== null && /^\d+$/.test(value) ? Number(value) : null;
  };
  return { minute: parse("x-ratelimit-remaining"), day: parse("x-quota-remaining"),
    month: parse("x-quota-month-remaining") };
}

export async function readGenrankJson(url, key, fetchImpl = fetch, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let response;
    try {
      response = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json", "Cache-Control": "no-cache" },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      if (attempt === 0) { await wait(1500); continue; }
      throw new SyncError("API_TIMEOUT_OR_NETWORK");
    }
    if (response.headers.get("x-genrank-stale")) throw new SyncError("STALE_API_RESPONSE");
    const quota = quotaRemaining(response.headers);
    if (response.status === 429 || response.status === 503) {
      const retryHeader = response.headers.get("retry-after");
      const retry = retryHeader === null ? Number.NaN : Number(retryHeader);
      const code = response.status === 429 ? "API_RATE_OR_QUOTA" : "API_UNAVAILABLE";
      if (attempt === 0 && Number.isFinite(retry) && retry >= 0 && retry <= 45 &&
          quota.day !== 0 && quota.month !== 0) { await wait(Math.max(1000, retry * 1000)); continue; }
      throw new SyncError(code);
    }
    if (!response.ok) throw new SyncError(`API_HTTP_${response.status}`);
    let data;
    try { data = await response.json(); } catch { throw new SyncError("API_BAD_JSON"); }
    return { data, quota };
  }
  throw new SyncError("API_RETRY_EXHAUSTED");
}
