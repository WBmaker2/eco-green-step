(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.GreenStepCore = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DEFAULT_IDS = ["meal", "water", "move", "energy", "resource"];
  const VALID_STATES = new Set(["done", "observed", "condition", "none"]);
  const MAX_MEASUREMENT = 1000000;

  function activityIds() {
    const configured = typeof globalThis !== "undefined" && globalThis.GreenStepData?.activities;
    return configured?.length ? configured.map((activity) => activity.id) : DEFAULT_IDS;
  }

  function todayKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function isValidDay(day) {
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const [year, month, date] = day.split("-").map(Number);
    const parsed = new Date(year, month - 1, date);
    return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === date;
  }

  function dayToDate(day) {
    if (!isValidDay(day)) return null;
    const [year, month, date] = day.split("-").map(Number);
    return new Date(year, month - 1, date);
  }

  function normalizeText(value, maxLength = 500) {
    return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
  }

  function normalizeAmount(value) {
    if (value === "" || value === null || typeof value === "undefined") return null;
    const number = typeof value === "number" ? value : Number(String(value).replace(",", "."));
    if (!Number.isFinite(number) || number < 0 || number > MAX_MEASUREMENT) return null;
    return Math.round(number * 100) / 100;
  }

  function normalizeState(value) {
    return VALID_STATES.has(value) ? value : "none";
  }

  function createEmptyActivities() {
    return Object.fromEntries(activityIds().map((id) => [id, { state: "none", amount: null }]));
  }

  function parseDate(value) {
    const parsed = new Date(value || "");
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  function legacyActivityIds(record) {
    const checked = Array.isArray(record?.checked) ? record.checked : [];
    const data = typeof globalThis !== "undefined" ? globalThis.GreenStepData : null;
    const fallbackCategories = {
      "식사": "meal",
      "물": "water",
      "이동": "move",
      "에너지": "energy",
      "자원": "resource"
    };
    return checked.map((value) => {
      const found = data?.activities?.find((activity) => activity.id === value || activity.category === value);
      return found?.id || fallbackCategories[value] || value;
    });
  }

  function normalizeActivities(record) {
    const output = createEmptyActivities();
    const source = record?.activities;
    const legacy = legacyActivityIds(record);
    activityIds().forEach((id) => {
      const raw = Array.isArray(source) ? source.find((activity) => activity.id === id) : source?.[id];
      const state = raw ? normalizeState(raw.state || (raw.completed ? "done" : "none")) : legacy.includes(id) ? "done" : "none";
      const amount = normalizeAmount(raw?.amount);
      output[id] = { state, amount };
    });
    return output;
  }

  function normalizeRecord(record = {}) {
    const fallbackDate = parseDate(record.date);
    const day = isValidDay(record.day) ? record.day : todayKey(fallbackDate);
    const rawPrediction = record.prediction || {};
    const rawConditions = record.conditions || {};
    const rawReflection = record.reflection || {};
    const legacyDiary = normalizeText(record.diary, 500);
    const date = parseDate(record.updatedAt || record.date).toISOString();

    return {
      id: normalizeText(record.id, 100) || `${day}-${Date.now()}`,
      day,
      date,
      prediction: {
        activityId: activityIds().includes(rawPrediction.activityId) ? rawPrediction.activityId : "",
        note: normalizeText(rawPrediction.note, 240)
      },
      activities: normalizeActivities(record),
      conditions: {
        type: ["choice", "condition", "mixed", "not-noted"].includes(rawConditions.type)
          ? rawConditions.type
          : "not-noted",
        note: normalizeText(rawConditions.note, 300)
      },
      reflection: {
        observed: normalizeText(rawReflection.observed, 300) || legacyDiary,
        reason: normalizeText(rawReflection.reason, 300),
        nextAction: normalizeText(rawReflection.nextAction, 300)
      },
      updatedAt: date
    };
  }

  function createEmptyRecord(day = todayKey()) {
    return normalizeRecord({ day, activities: createEmptyActivities() });
  }

  function getRecordStats(record) {
    const normalized = normalizeRecord(record);
    const items = Object.values(normalized.activities);
    return {
      recordedCount: items.filter((item) => item.state !== "none").length,
      doneCount: items.filter((item) => item.state === "done").length,
      measuredCount: items.filter((item) => item.amount !== null).length,
      conditionCount: items.filter((item) => item.state === "condition").length,
      reflectionCount: [normalized.reflection.observed, normalized.reflection.reason, normalized.reflection.nextAction]
        .filter(Boolean).length
    };
  }

  function sortRecords(records) {
    return records.map(normalizeRecord).sort((a, b) => {
      if (a.day !== b.day) return b.day.localeCompare(a.day);
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }

  function filterByPeriod(records, period, referenceDay = todayKey()) {
    const normalized = sortRecords(records);
    if (period === "all") return normalized;
    const days = Number(period);
    if (!Number.isFinite(days) || days <= 0) return normalized;
    const end = dayToDate(referenceDay) || new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - (days - 1));
    return normalized.filter((record) => {
      const date = dayToDate(record.day);
      return date && date >= start && date <= end;
    });
  }

  function getDailyStats(records) {
    const grouped = new Map();
    sortRecords(records).forEach((record) => {
      const stats = getRecordStats(record);
      const current = grouped.get(record.day) || {
        day: record.day,
        recordedTotal: 0,
        doneTotal: 0,
        measuredTotal: 0,
        count: 0
      };
      current.recordedTotal += stats.recordedCount;
      current.doneTotal += stats.doneCount;
      current.measuredTotal += stats.measuredCount;
      current.count += 1;
      grouped.set(record.day, current);
    });

    return Array.from(grouped.values())
      .map((item) => ({
        day: item.day,
        recorded: Math.round((item.recordedTotal / item.count) * 10) / 10,
        done: Math.round((item.doneTotal / item.count) * 10) / 10,
        measured: Math.round((item.measuredTotal / item.count) * 10) / 10,
        count: item.count
      }))
      .sort((a, b) => a.day.localeCompare(b.day));
  }

  function findPreviousRecord(record, records) {
    return sortRecords(records).find((candidate) => candidate.day < record.day) || null;
  }

  function compareRecords(current, previous) {
    if (!current || !previous) return { available: false, recordedDelta: null, measuredDelta: null, doneDelta: null };
    const currentStats = getRecordStats(current);
    const previousStats = getRecordStats(previous);
    return {
      available: true,
      previousDay: previous.day,
      recordedDelta: currentStats.recordedCount - previousStats.recordedCount,
      measuredDelta: currentStats.measuredCount - previousStats.measuredCount,
      doneDelta: currentStats.doneCount - previousStats.doneCount
    };
  }

  function validateRecord(record) {
    const normalized = normalizeRecord(record);
    const errors = [];
    if (!isValidDay(normalized.day)) errors.push("날짜를 확인해 주세요.");
    Object.entries(normalized.activities).forEach(([id, item]) => {
      const raw = record?.activities?.[id];
      if (raw && raw.amount !== "" && raw.amount !== null && typeof raw.amount !== "undefined" && normalizeAmount(raw.amount) === null) {
        errors.push(`${id} 측정값은 0 이상의 숫자로 입력해 주세요.`);
      }
      if (!VALID_STATES.has(item.state)) errors.push(`${id} 기록 상태를 확인해 주세요.`);
    });
    return { valid: errors.length === 0, errors };
  }

  function csvEscape(value) {
    const text = value === null || typeof value === "undefined" ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function toCsv(records, activities) {
    const columns = ["날짜", "예상 활동", "예상 메모"];
    activities.forEach((activity) => columns.push(`${activity.category} 상태`, `${activity.category} 수치`, `${activity.category} 단위`));
    columns.push("조건 구분", "조건 메모", "오늘 본 변화", "그 까닭", "다음에 할 일");
    const rows = sortRecords(records).map((record) => {
      const normalized = normalizeRecord(record);
      const row = [
        normalized.day,
        activities.find((activity) => activity.id === normalized.prediction.activityId)?.category || "",
        normalized.prediction.note
      ];
      activities.forEach((activity) => {
        const item = normalized.activities[activity.id];
        row.push(item.state, item.amount ?? "", activity.unit);
      });
      row.push(
        normalized.conditions.type,
        normalized.conditions.note,
        normalized.reflection.observed,
        normalized.reflection.reason,
        normalized.reflection.nextAction
      );
      return row;
    });
    return `\ufeff${[columns, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n")}`;
  }

  function formatDelta(value) {
    if (value === null || typeof value === "undefined") return "비교 자료 없음";
    if (value === 0) return "변화 없음";
    return value > 0 ? `+${value}` : String(value);
  }

  function makeSummary(record, records, alias, visibility, activities) {
    const normalized = normalizeRecord(record);
    const stats = getRecordStats(normalized);
    const previous = findPreviousRecord(normalized, records);
    const comparison = compareRecords(normalized, previous);
    const visible = visibility === "private" ? "나만 보기" : visibility === "teacher" ? "선생님에게 제출" : "별칭으로 학급 공유";
    const activityLines = activities.map((activity) => {
      const item = normalized.activities[activity.id];
      const amount = item.amount === null ? "수치 없음" : `${item.amount}${activity.unit}`;
      const state = item.state === "done" ? "실천" : item.state === "observed" ? "관찰" : item.state === "condition" ? "조건" : "미기록";
      return `- ${activity.category}: ${state}, ${amount}`;
    });
    return [
      `GreenStep 관찰 요약 · ${normalizeText(alias, 40) || "학생"}`,
      `날짜: ${normalized.day}`,
      `공개 범위: ${visible}`,
      `기록한 항목: ${stats.recordedCount}/${activities.length} · 수치를 남긴 항목: ${stats.measuredCount}/${activities.length}`,
      comparison.available
        ? `이전 기록(${comparison.previousDay})과 비교한 기록 항목 변화: ${formatDelta(comparison.recordedDelta)}`
        : "이전 기록과 비교할 자료가 아직 없습니다.",
      "",
      "관찰 자료",
      ...activityLines,
      "",
      `오늘 본 변화: ${normalized.reflection.observed || "-"}`,
      `그 까닭: ${normalized.reflection.reason || "-"}`,
      `다음에 할 일: ${normalized.reflection.nextAction || "-"}`
    ].join("\n");
  }

  return {
    MAX_MEASUREMENT,
    todayKey,
    isValidDay,
    normalizeAmount,
    normalizeRecord,
    createEmptyRecord,
    getRecordStats,
    sortRecords,
    filterByPeriod,
    getDailyStats,
    findPreviousRecord,
    compareRecords,
    validateRecord,
    toCsv,
    makeSummary
  };
});
