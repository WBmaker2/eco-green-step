const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const core = require("../src/core.js");

const activities = [
  { id: "meal", category: "식사", unit: "g" },
  { id: "water", category: "물", unit: "분" },
  { id: "move", category: "이동", unit: "km" },
  { id: "energy", category: "에너지", unit: "회" },
  { id: "resource", category: "자원", unit: "개" }
];

function record(day, overrides = {}) {
  return core.normalizeRecord({
    day,
    prediction: { activityId: "meal", note: "조금 줄어들 것 같아요." },
    activities: {
      meal: { state: "done", amount: 20 },
      water: { state: "observed", amount: 4 },
      move: { state: "condition", amount: "" },
      energy: { state: "none", amount: "" },
      resource: { state: "none", amount: "" }
    },
    conditions: { type: "mixed", note: "비가 왔어요." },
    reflection: { observed: "남은 양을 확인했어요.", reason: "미리 덜었어요.", nextAction: "내일도 기록할 거예요." },
    ...overrides
  });
}

test("legacy 점수 기록은 관찰 자료 구조로 안전하게 이동된다", () => {
  const migrated = core.normalizeRecord({
    day: "2026-08-20",
    checked: ["식사", "water"],
    diary: "오늘은 음식을 남기지 않았어요."
  });
  assert.equal(migrated.activities.meal.state, "done");
  assert.equal(migrated.activities.water.state, "done");
  assert.equal(migrated.reflection.observed, "오늘은 음식을 남기지 않았어요.");
  assert.equal(core.getRecordStats(migrated).recordedCount, 2);
});

test("측정값과 조건을 점수 없이 집계한다", () => {
  const current = record("2026-08-21");
  assert.deepEqual(core.getRecordStats(current), {
    recordedCount: 3,
    doneCount: 1,
    measuredCount: 2,
    conditionCount: 1,
    reflectionCount: 3
  });
});

test("기간 필터와 이전 기록 비교가 날짜 경계를 지킨다", () => {
  const records = [record("2026-08-21"), record("2026-08-17"), record("2026-08-10")];
  const recent = core.filterByPeriod(records, "7", "2026-08-21");
  assert.deepEqual(recent.map((item) => item.day), ["2026-08-21", "2026-08-17"]);
  const previous = core.findPreviousRecord(records[0], records);
  assert.equal(previous.day, "2026-08-17");
  assert.deepEqual(core.compareRecords(records[0], previous), {
    available: true,
    previousDay: "2026-08-17",
    recordedDelta: 0,
    measuredDelta: 0,
    doneDelta: 0
  });
});

test("잘못된 수치는 저장 전 검증에서 발견된다", () => {
  const draft = { day: "2026-08-21", activities: { meal: { state: "observed", amount: "-3" } } };
  const result = core.validateRecord(draft);
  assert.equal(result.valid, false);
  assert.match(result.errors[0], /meal/);
});

test("CSV는 쉼표와 줄바꿈을 보존하고 단위를 함께 내보낸다", () => {
  const csv = core.toCsv([record("2026-08-21", { reflection: { observed: "쉼표, 줄바꿈\n확인", reason: "이유", nextAction: "다음" } })], activities);
  assert.match(csv, /식사 상태/);
  assert.match(csv, /"쉼표, 줄바꿈\n확인"/);
  assert.match(csv, /,g,/);
});

test("localStorage 어댑터가 날짜별 수정과 삭제를 처리한다", () => {
  const values = new Map();
  const localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  };
  const sandbox = { window: { localStorage }, GreenStepCore: core };
  sandbox.window.GreenStepCore = core;
  const storageSource = fs.readFileSync(path.join(__dirname, "../src/storage.js"), "utf8");
  vm.runInNewContext(storageSource, sandbox);
  const storage = sandbox.window.GreenStepStorage;
  storage.upsertRecord(record("2026-08-21"), localStorage);
  storage.upsertRecord(record("2026-08-21", { reflection: { observed: "수정", reason: "이유", nextAction: "다음" } }), localStorage);
  assert.equal(storage.getRecords(localStorage).length, 1);
  assert.equal(storage.getRecord("2026-08-21", localStorage).reflection.observed, "수정");
  assert.equal(storage.deleteRecord("2026-08-21", localStorage), true);
  assert.equal(storage.getRecords(localStorage).length, 0);
});
