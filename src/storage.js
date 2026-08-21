(function (global) {
  const core = global.GreenStepCore;
  const CURRENT_KEY = "greenstep-diary-records-v2";
  const LEGACY_RECORDS_KEY = "greenstep-diary-records";
  const LEGACY_LATEST_KEY = "greenstep-latest-record";

  function readJson(store, key, fallback) {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(store, key, value) {
    try {
      store.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function currentStore() {
    try {
      return global.localStorage;
    } catch {
      return null;
    }
  }

  function getRecords(store = currentStore()) {
    if (!store) return [];
    const current = readJson(store, CURRENT_KEY, null);
    if (Array.isArray(current)) return core.sortRecords(current);

    const legacy = readJson(store, LEGACY_RECORDS_KEY, null);
    const latest = readJson(store, LEGACY_LATEST_KEY, null);
    const migrated = Array.isArray(legacy) && legacy.length ? legacy : latest ? [latest] : [];
    const normalized = core.sortRecords(migrated);
    if (normalized.length) writeJson(store, CURRENT_KEY, normalized);
    return normalized;
  }

  function saveRecords(records, store = currentStore()) {
    if (!store) return false;
    return writeJson(store, CURRENT_KEY, core.sortRecords(records));
  }

  function getRecord(day, store = currentStore()) {
    return getRecords(store).find((record) => record.day === day) || null;
  }

  function upsertRecord(record, store = currentStore()) {
    const normalized = core.normalizeRecord(record);
    const records = getRecords(store).filter((item) => item.day !== normalized.day);
    records.push(normalized);
    return saveRecords(records, store) ? normalized : null;
  }

  function deleteRecord(day, store = currentStore()) {
    const records = getRecords(store);
    const next = records.filter((record) => record.day !== day);
    if (next.length === records.length) return false;
    return saveRecords(next, store);
  }

  function clearRecords(store = currentStore()) {
    if (!store) return false;
    try {
      store.removeItem(CURRENT_KEY);
      return true;
    } catch {
      return false;
    }
  }

  global.GreenStepStorage = {
    CURRENT_KEY,
    getRecords,
    saveRecords,
    getRecord,
    upsertRecord,
    deleteRecord,
    clearRecords
  };
})(window);
