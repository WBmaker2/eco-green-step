(function (global) {
  const data = global.GreenStepData;
  const core = global.GreenStepCore;
  const storage = global.GreenStepStorage;
  const render = global.GreenStepRender;
  const charts = global.GreenStepCharts;

  const refs = {
    stepTabs: document.querySelector("#stepTabs"),
    diaryForm: document.querySelector("#diaryForm"),
    recordDate: document.querySelector("#recordDate"),
    todayButton: document.querySelector("#todayButton"),
    recordStatus: document.querySelector("#recordStatus"),
    startButton: document.querySelector("#startButton"),
    predictionActivity: document.querySelector("#predictionActivity"),
    predictionNote: document.querySelector("#predictionNote"),
    predictionCount: document.querySelector("#predictionCount"),
    activityRows: document.querySelector("#activityRows"),
    observeValidation: document.querySelector("#observeValidation"),
    comparisonContent: document.querySelector("#comparisonContent"),
    comparisonNote: document.querySelector("#comparisonNote"),
    comparisonCount: document.querySelector("#comparisonCount"),
    conditionNote: document.querySelector("#conditionNote"),
    reflectionReason: document.querySelector("#reflectionReason"),
    reflectionNextAction: document.querySelector("#reflectionNextAction"),
    finalCheck: document.querySelector("#finalCheck"),
    saveValidation: document.querySelector("#saveValidation"),
    saveButton: document.querySelector("#saveButton"),
    quickRecordSummary: document.querySelector("#quickRecordSummary"),
    insightSummary: document.querySelector("#insightSummary"),
    coverageChart: document.querySelector("#coverageChart"),
    trendChart: document.querySelector("#trendChart"),
    trendEmpty: document.querySelector("#trendEmpty"),
    periodSelect: document.querySelector("#periodSelect"),
    historyList: document.querySelector("#historyList"),
    aliasInput: document.querySelector("#aliasInput"),
    visibilitySelect: document.querySelector("#visibilitySelect"),
    summaryButton: document.querySelector("#summaryButton"),
    csvButton: document.querySelector("#csvButton"),
    jsonButton: document.querySelector("#jsonButton"),
    summaryOutput: document.querySelector("#summaryOutput"),
    updatesButton: document.querySelector("#updatesButton"),
    updatesModal: document.querySelector("#updatesModal"),
    closeUpdatesButton: document.querySelector("#closeUpdatesButton"),
    updateList: document.querySelector("#updateList"),
    toast: document.querySelector("#toast"),
    toastTitle: document.querySelector("#toastTitle"),
    toastMessage: document.querySelector("#toastMessage")
  };

  const state = {
    step: 0,
    record: core.createEmptyRecord(),
    records: [],
    dirty: false,
    savedSnapshot: "",
    toastTimer: null
  };

  function text(element, value) {
    if (element) element.textContent = value;
  }

  function showToast(message, title = "안내") {
    text(refs.toastTitle, title);
    text(refs.toastMessage, message);
    refs.toast.classList.add("is-visible");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => refs.toast.classList.remove("is-visible"), 3600);
  }

  function populateSelects() {
    data.activities.forEach((activity) => {
      refs.predictionActivity.append(new Option(`${activity.category} · ${activity.title}`, activity.id));
    });
    data.visibilityOptions.forEach((option) => {
      refs.visibilitySelect.append(new Option(option.label, option.id));
    });
    refs.predictionActivity.value = data.activities[0].id;
    refs.visibilitySelect.value = data.visibilityOptions[0].id;
  }

  function readDraft() {
    const activities = {};
    data.activities.forEach((activity) => {
      const stateInput = document.querySelector(`[data-activity-state="${activity.id}"]`);
      const amountInput = document.querySelector(`[data-activity-amount="${activity.id}"]`);
      activities[activity.id] = {
        state: stateInput?.value || "none",
        amount: amountInput?.value ?? ""
      };
    });
    return {
      ...state.record,
      day: refs.recordDate.value,
      prediction: {
        activityId: refs.predictionActivity.value,
        note: refs.predictionNote.value
      },
      activities,
      conditions: {
        type: document.querySelector("input[name=conditionType]:checked")?.value || "not-noted",
        note: refs.conditionNote.value
      },
      reflection: {
        observed: refs.comparisonNote.value,
        reason: refs.reflectionReason.value,
        nextAction: refs.reflectionNextAction.value
      }
    };
  }

  function syncRecord() {
    const draft = readDraft();
    const nextRecord = core.normalizeRecord(draft);
    state.record = nextRecord;
    state.dirty = JSON.stringify(nextRecord) !== state.savedSnapshot;
    return draft;
  }

  function fillForm(record) {
    const normalized = core.normalizeRecord(record);
    refs.recordDate.value = normalized.day;
    refs.predictionActivity.value = normalized.prediction.activityId || data.activities[0].id;
    refs.predictionNote.value = normalized.prediction.note;
    refs.comparisonNote.value = normalized.reflection.observed;
    refs.conditionNote.value = normalized.conditions.note;
    refs.reflectionReason.value = normalized.reflection.reason;
    refs.reflectionNextAction.value = normalized.reflection.nextAction;
    document.querySelectorAll("input[name=conditionType]").forEach((input) => {
      input.checked = input.value === normalized.conditions.type;
    });
    render.renderActivities(refs.activityRows, normalized, data.activities, data.activityStates);
    updateCounts();
  }

  function loadDay(day, message) {
    if (!core.isValidDay(day)) {
      showToast("날짜를 올바르게 선택해 주세요.", "날짜 확인");
      return;
    }
    state.records = storage.getRecords();
    const existing = state.records.find((record) => record.day === day);
    state.record = existing || core.createEmptyRecord(day);
    state.dirty = false;
    state.savedSnapshot = JSON.stringify(state.record);
    fillForm(state.record);
    renderAll();
    if (message) text(refs.recordStatus, message);
  }

  function updateCounts() {
    text(refs.predictionCount, String(refs.predictionNote.value.length));
    text(refs.comparisonCount, String(refs.comparisonNote.value.length));
  }

  function renderLiveSummary() {
    const stats = core.getRecordStats(state.record);
    const hasContent = stats.recordedCount || stats.measuredCount || state.record.reflection.nextAction || state.record.prediction.note;
    if (!hasContent) {
      refs.quickRecordSummary.replaceChildren(
        createText("strong", "아직 오늘 기록을 시작하지 않았어요."),
        createText("span", "측정값이 없어도 관찰한 말부터 남길 수 있어요.")
      );
      return;
    }
    refs.quickRecordSummary.replaceChildren(
      createText("strong", `${state.record.day} · ${stats.recordedCount}개 항목을 기록했어요.`),
      createText("span", state.record.reflection.nextAction ? `다음 목표: ${state.record.reflection.nextAction}` : "마지막 단계에서 다음 목표를 적어 보세요.")
    );
  }

  function createText(tag, value) {
    const element = document.createElement(tag);
    element.textContent = value;
    return element;
  }

  function renderInsight() {
    const stats = core.getRecordStats(state.record);
    text(refs.insightSummary.querySelector('[data-insight="recorded"]'), `${stats.recordedCount}/${data.activities.length}`);
    text(refs.insightSummary.querySelector('[data-insight="measured"]'), `${stats.measuredCount}/${data.activities.length}`);
    text(refs.insightSummary.querySelector('[data-insight="condition"]'), `${stats.conditionCount}개`);
    charts.renderCoverage(refs.coverageChart, state.record, data.activities);
  }

  function renderHistoryArea() {
    const referenceDay = state.record.day || core.todayKey();
    const periodRecords = core.filterByPeriod(state.records, refs.periodSelect.value, referenceDay);
    render.renderPeriodSummary(refs.historyList.parentElement.parentElement.querySelector(".period-control"), periodRecords, state.records, data.activities);
    render.renderHistory(refs.historyList, state.records, state.record.day);
    const dailyStats = core.getDailyStats(periodRecords);
    refs.trendEmpty.hidden = dailyStats.length > 0;
    refs.trendChart.hidden = dailyStats.length === 0;
    charts.renderTrend(refs.trendChart, dailyStats);
  }

  function renderAll() {
    render.renderSteps(refs.stepTabs, data.steps, state.step);
    render.renderComparison(refs.comparisonContent, state.record, core.findPreviousRecord(state.record, state.records), data.activities);
    renderInsight();
    renderHistoryArea();
    renderLiveSummary();
    updateFinalCheck();
    updateCounts();
  }

  function updateFinalCheck() {
    const observed = refs.comparisonNote.value.trim();
    const reason = refs.reflectionReason.value.trim();
    const nextAction = refs.reflectionNextAction.value.trim();
    const completed = [observed, reason, nextAction].filter(Boolean).length;
    text(refs.finalCheck, completed === 3
      ? "좋아요. 오늘 본 변화, 그 까닭, 다음 목표가 모두 준비됐어요."
      : `저장 전 확인: 성찰 문장 ${completed}/3개가 준비됐어요.`);
  }

  function setStep(step, shouldScroll = true) {
    state.step = Math.min(data.steps.length - 1, Math.max(0, Number(step)));
    document.querySelectorAll("[data-step-panel]").forEach((panel) => {
      panel.classList.toggle("is-active", Number(panel.dataset.stepPanel) === state.step);
    });
    render.renderSteps(refs.stepTabs, data.steps, state.step);
    if (shouldScroll) {
      const active = document.querySelector(`[data-step-panel="${state.step}"]`);
      active?.scrollIntoView({ behavior: "smooth", block: "start" });
      const heading = active?.querySelector("h2");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus({ preventScroll: true });
    }
  }

  function validateForStep(targetStep, draft) {
    if (targetStep < 2) return { valid: true, errors: [] };
    const result = core.validateRecord(draft);
    render.renderValidation(refs.observeValidation, targetStep >= 2 ? result.errors : []);
    return result;
  }

  function goNext(targetStep) {
    const draft = syncRecord();
    const result = validateForStep(targetStep, draft);
    if (!result.valid) {
      showToast("수치 입력을 확인한 뒤 다음 단계로 가 주세요.", "입력 확인");
      return;
    }
    render.renderValidation(refs.observeValidation, []);
    renderAll();
    setStep(targetStep);
  }

  function saveRecord() {
    const draft = syncRecord();
    const errors = core.validateRecord(draft).errors;
    if (!draft.reflection.observed.trim()) errors.push("오늘 본 변화를 적어 주세요.");
    if (!draft.reflection.reason.trim()) errors.push("그 까닭을 적어 주세요.");
    if (!draft.reflection.nextAction.trim()) errors.push("다음에 할 일을 적어 주세요.");
    render.renderValidation(refs.saveValidation, errors);
    if (errors.length) {
      showToast("성찰 내용을 모두 적으면 저장할 수 있어요.", "저장 전 확인");
      return;
    }
    const saved = storage.upsertRecord({ ...state.record, updatedAt: new Date().toISOString() });
    if (!saved) {
      showToast("브라우저 저장 공간에 접근하지 못했어요.", "저장 실패");
      return;
    }
    state.record = saved;
    state.records = storage.getRecords();
    state.dirty = false;
    state.savedSnapshot = JSON.stringify(saved);
    renderAll();
    text(refs.recordStatus, `${saved.day} 기록을 저장했어요.`);
    showToast(`${saved.day}의 관찰 자료와 다음 목표를 보관했어요.`, "기록 저장 완료");
  }

  function handleDateChange() {
    if (state.dirty && hasDraftContent() && !window.confirm("저장하지 않은 현재 기록은 사라져요. 날짜를 바꿀까요?")) {
      refs.recordDate.value = state.record.day;
      return;
    }
    loadDay(refs.recordDate.value, `${refs.recordDate.value} 기록을 준비했어요.`);
    setStep(0, false);
  }

  function hasDraftContent() {
    const stats = core.getRecordStats(state.record);
    return Boolean(stats.recordedCount || stats.measuredCount || state.record.prediction.note || state.record.reflection.observed || state.record.reflection.reason || state.record.reflection.nextAction);
  }

  function openHistoryDay(day) {
    loadDay(day, `${day} 기록을 불러왔어요.`);
    setStep(0);
    showToast(`${day} 기록을 불러왔어요.`, "기록 불러오기");
  }

  function deleteHistoryDay(day) {
    if (!window.confirm(`${day} 기록을 삭제할까요? 삭제하면 이 브라우저에서 복구할 수 없어요.`)) return;
    if (!storage.deleteRecord(day)) return;
    state.records = storage.getRecords();
    if (state.record.day === day) {
      state.record = core.createEmptyRecord(day);
      state.dirty = false;
      state.savedSnapshot = JSON.stringify(state.record);
      fillForm(state.record);
    }
    renderAll();
    text(refs.recordStatus, `${day} 기록을 삭제했어요.`);
    showToast(`${day} 기록을 삭제했어요.`, "기록 삭제");
  }

  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function createSummary() {
    const record = core.normalizeRecord(readDraft());
    const summary = core.makeSummary(record, state.records, refs.aliasInput.value, refs.visibilitySelect.value, data.activities);
    refs.summaryOutput.hidden = false;
    refs.summaryOutput.value = summary;
    refs.summaryOutput.focus();
    refs.summaryOutput.select();
    showToast("요약 카드를 만들었어요. 필요한 범위만 복사해 제출하세요.", "요약 카드 준비");
  }

  function exportCsv() {
    if (!state.records.length) {
      showToast("먼저 저장한 기록이 있어야 CSV를 만들 수 있어요.", "내보내기 안내");
      return;
    }
    download(`greenstep-records-${core.todayKey()}.csv`, core.toCsv(state.records, data.activities), "text/csv;charset=utf-8");
    showToast("CSV 파일을 내려받았어요.", "내보내기 완료");
  }

  function exportJson() {
    if (!state.records.length) {
      showToast("먼저 저장한 기록이 있어야 JSON 백업을 만들 수 있어요.", "내보내기 안내");
      return;
    }
    const payload = { app: "GreenStep", exportedAt: new Date().toISOString(), records: state.records };
    download(`greenstep-backup-${core.todayKey()}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
    showToast("JSON 백업 파일을 내려받았어요.", "백업 완료");
  }

  function openUpdates() {
    refs.updatesModal.hidden = false;
    document.body.classList.add("is-modal-open");
    render.renderUpdates(refs.updateList, data.updates);
    refs.closeUpdatesButton.focus();
  }

  function closeUpdates() {
    refs.updatesModal.hidden = true;
    document.body.classList.remove("is-modal-open");
    refs.updatesButton.focus();
  }

  function markInputChanged() {
    syncRecord();
    render.renderComparison(refs.comparisonContent, state.record, core.findPreviousRecord(state.record, state.records), data.activities);
    renderInsight();
    renderLiveSummary();
    updateCounts();
    updateFinalCheck();
  }

  function bindEvents() {
    refs.startButton.addEventListener("click", () => setStep(0));
    refs.todayButton.addEventListener("click", () => {
      refs.recordDate.value = core.todayKey();
      handleDateChange();
    });
    refs.recordDate.addEventListener("change", handleDateChange);
    refs.diaryForm.addEventListener("submit", (event) => {
      event.preventDefault();
      saveRecord();
    });
    refs.diaryForm.addEventListener("input", markInputChanged);
    refs.diaryForm.addEventListener("change", markInputChanged);
    document.addEventListener("click", (event) => {
      const next = event.target.closest("[data-next-step]");
      const previous = event.target.closest("[data-previous-step]");
      const tab = event.target.closest("[data-step-index]");
      const open = event.target.closest("[data-open-day]");
      const remove = event.target.closest("[data-delete-day]");
      if (next) goNext(Number(next.dataset.nextStep));
      if (previous) setStep(Number(previous.dataset.previousStep));
      if (tab) setStep(Number(tab.dataset.stepIndex));
      if (open) openHistoryDay(open.dataset.openDay);
      if (remove) deleteHistoryDay(remove.dataset.deleteDay);
    });
    refs.periodSelect.addEventListener("change", () => {
      renderHistoryArea();
    });
    refs.summaryButton.addEventListener("click", createSummary);
    refs.csvButton.addEventListener("click", exportCsv);
    refs.jsonButton.addEventListener("click", exportJson);
    refs.updatesButton.addEventListener("click", openUpdates);
    refs.closeUpdatesButton.addEventListener("click", closeUpdates);
    refs.updatesModal.addEventListener("click", (event) => {
      if (event.target === refs.updatesModal) closeUpdates();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !refs.updatesModal.hidden) closeUpdates();
    });
  }

  function init() {
    populateSelects();
    state.records = storage.getRecords();
    loadDay(core.todayKey(), "오늘 기록을 준비했어요.");
    bindEvents();
    render.renderUpdates(refs.updateList, data.updates);
  }

  init();
})(window);
