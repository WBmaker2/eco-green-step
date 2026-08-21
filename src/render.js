(function (global) {
  const core = global.GreenStepCore;

  function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (typeof text === "string") element.textContent = text;
    return element;
  }

  function fieldLabel(text, htmlFor, extraText = "") {
    const label = el("label", "field-label", text);
    label.htmlFor = htmlFor;
    if (extraText) label.append(el("span", "field-unit", extraText));
    return label;
  }

  function renderSteps(container, steps, activeStep) {
    container.replaceChildren();
    steps.forEach((step, index) => {
      const button = el("button", `step-tab ${index === activeStep ? "is-active" : ""} ${index < activeStep ? "is-complete" : ""}`);
      button.type = "button";
      button.dataset.stepIndex = String(index);
      button.setAttribute("aria-current", index === activeStep ? "step" : "false");
      button.append(el("span", "step-number", step.number), el("span", "step-label", step.label));
      container.append(button);
    });
  }

  function renderActivities(container, record, activities, states) {
    container.replaceChildren();
    activities.forEach((activity) => {
      const item = record.activities[activity.id] || { state: "none", amount: null };
      const article = el("article", "activity-row");
      article.dataset.activityId = activity.id;
      article.style.setProperty("--activity-color", activity.color);

      const icon = el("span", "activity-icon", activity.icon);
      icon.setAttribute("aria-hidden", "true");
      const content = el("div", "activity-content");
      content.append(el("div", "activity-heading", `${activity.category} · ${activity.title}`));
      content.append(el("p", "activity-prompt", activity.prompt));
      content.append(el("p", "activity-hint", activity.hint));

      const controls = el("div", "activity-controls");
      const stateId = `state-${activity.id}`;
      const amountId = `amount-${activity.id}`;
      controls.append(fieldLabel("오늘의 기록", stateId));
      const stateSelect = document.createElement("select");
      stateSelect.id = stateId;
      stateSelect.className = "control-input activity-state";
      stateSelect.dataset.activityState = activity.id;
      states.forEach((state) => {
        const option = new Option(state.label, state.id, false, item.state === state.id);
        stateSelect.append(option);
      });
      controls.append(stateSelect);
      controls.append(fieldLabel(activity.unitLabel, amountId, activity.unit));
      const amount = document.createElement("input");
      amount.type = "number";
      amount.id = amountId;
      amount.className = "control-input activity-amount";
      amount.dataset.activityAmount = activity.id;
      amount.min = "0";
      amount.max = String(core.MAX_MEASUREMENT);
      amount.step = "0.01";
      amount.inputMode = "decimal";
      amount.placeholder = "선택 입력";
      amount.value = item.amount === null ? "" : String(item.amount);
      amount.setAttribute("aria-describedby", `${amountId}-hint`);
      controls.append(amount);
      const amountHint = el("p", "input-hint", `단위: ${activity.unit} · 수치는 선택 입력`);
      amountHint.id = `${amountId}-hint`;
      controls.append(amountHint);

      article.append(icon, content, controls);
      container.append(article);
    });
  }

  function renderComparison(container, record, previous, activities) {
    container.replaceChildren();
    const stats = core.getRecordStats(record);
    const comparison = core.compareRecords(record, previous);
    const intro = el("p", "comparison-intro", comparison.available
      ? `${comparison.previousDay}의 기록과 오늘의 자료를 비교해 보세요.`
      : "비교할 이전 기록이 아직 없어요. 첫 기록도 다음 비교를 위한 중요한 자료예요.");
    container.append(intro);

    const grid = el("div", "comparison-grid");
    const values = [
      ["기록한 항목", `${stats.recordedCount}/${activities.length}`, comparison.available ? `이전보다 ${formatDelta(comparison.recordedDelta)}` : "첫 기록"],
      ["수치를 남긴 항목", `${stats.measuredCount}/${activities.length}`, comparison.available ? `이전보다 ${formatDelta(comparison.measuredDelta)}` : "같은 방법으로 계속 기록"],
      ["조건으로 어려웠던 항목", `${stats.conditionCount}개`, "조건도 자료입니다"]
    ];
    values.forEach(([label, value, note]) => {
      const item = el("div", "comparison-metric");
      item.append(el("span", "comparison-label", label), el("strong", "comparison-value", value), el("small", "comparison-note", note));
      grid.append(item);
    });
    container.append(grid);

    const list = el("div", "comparison-list");
    activities.forEach((activity) => {
      const current = record.activities[activity.id];
      const old = previous?.activities?.[activity.id];
      const line = el("div", "comparison-line");
      line.append(el("span", "comparison-category", `${activity.icon} ${activity.category}`));
      line.append(el("span", "comparison-value-small", `${formatItem(current, activity)} → ${old ? formatItem(old, activity) : "이전 자료 없음"}`));
      list.append(line);
    });
    container.append(list);
  }

  function formatItem(item, activity) {
    if (!item || item.state === "none") return "미기록";
    const state = item.state === "done" ? "실천" : item.state === "observed" ? "관찰" : "조건";
    return `${state}${item.amount === null ? "" : ` · ${item.amount}${activity.unit}`}`;
  }

  function formatDelta(value) {
    if (value === null || typeof value === "undefined") return "비교 자료 없음";
    if (value === 0) return "변화 없음";
    return value > 0 ? `+${value}` : String(value);
  }

  function renderPeriodSummary(container, periodRecords, allRecords, activities) {
    const stats = periodRecords.map(core.getRecordStats);
    const totals = stats.reduce((result, item) => ({
      recorded: result.recorded + item.recordedCount,
      measured: result.measured + item.measuredCount,
      conditions: result.conditions + item.conditionCount
    }), { recorded: 0, measured: 0, conditions: 0 });
    const days = periodRecords.length;
    container.querySelector("[data-metric=days]").textContent = `${days}일`;
    container.querySelector("[data-metric=recorded]").textContent = days ? `${Math.round((totals.recorded / days) * 10) / 10}개` : "--";
    container.querySelector("[data-metric=measured]").textContent = days ? `${Math.round((totals.measured / days) * 10) / 10}개` : "--";
    const note = container.querySelector("[data-period-note]");
    note.textContent = days
      ? `${activities.length}개 항목 중 하루 평균 기록한 자료 수예요. 단위가 다른 수치는 합치지 않았어요.`
      : `최근 기간에 기록이 없어요. ${activities.length}개 중 하나를 관찰하는 것부터 시작해 보세요.`;
    const conditionNote = container.querySelector("[data-condition-note]");
    conditionNote.textContent = totals.conditions ? `조건 때문에 어려웠던 기록 ${totals.conditions}개도 함께 보관했어요.` : "조건을 적어 두면 다음 목표를 더 현실적으로 세울 수 있어요.";
  }

  function renderHistory(container, records, selectedDay) {
    container.replaceChildren();
    if (!records.length) {
      container.append(el("div", "empty-state compact", "아직 저장한 기록이 없어요. 첫 관찰 자료를 남겨 보세요."));
      return;
    }
    records.slice(0, 12).forEach((record) => {
      const stats = core.getRecordStats(record);
      const item = el("article", `history-item ${record.day === selectedDay ? "is-selected" : ""}`);
      const open = el("button", "history-open");
      open.type = "button";
      open.dataset.openDay = record.day;
      open.append(
        el("span", "history-date", record.day),
        el("strong", "history-title", `${stats.recordedCount}개 항목 기록 · ${stats.measuredCount}개 수치`),
        el("span", "history-preview", record.reflection.nextAction || record.reflection.observed || "성찰 메모가 아직 없어요.")
      );
      const actions = el("div", "history-actions");
      const edit = el("button", "text-button", "불러오기");
      edit.type = "button";
      edit.dataset.openDay = record.day;
      const remove = el("button", "text-button danger", "삭제");
      remove.type = "button";
      remove.dataset.deleteDay = record.day;
      actions.append(edit, remove);
      item.append(open, actions);
      container.append(item);
    });
  }

  function renderUpdates(container, updates) {
    container.replaceChildren();
    updates.forEach((update) => {
      const item = el("li", "update-item");
      item.append(el("span", "update-date", update.date), el("strong", "update-label", update.label), el("p", "update-text", update.text));
      container.append(item);
    });
  }

  function renderValidation(container, messages = []) {
    container.replaceChildren();
    if (!messages.length) return;
    const box = el("div", "validation-message", "입력 내용을 확인해 주세요.");
    const list = el("ul", "validation-list");
    messages.forEach((message) => list.append(el("li", "", message)));
    box.append(list);
    container.append(box);
  }

  global.GreenStepRender = {
    renderSteps,
    renderActivities,
    renderComparison,
    renderPeriodSummary,
    renderHistory,
    renderUpdates,
    renderValidation,
    formatItem
  };
})(window);
