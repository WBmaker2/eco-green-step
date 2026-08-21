(function (global) {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function clear(element) {
    while (element.firstChild) element.removeChild(element.firstChild);
  }

  function node(tag, attrs = {}, text = "") {
    const element = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
    if (text) element.textContent = text;
    return element;
  }

  function renderCoverage(svg, record, activities) {
    clear(svg);
    const width = 760;
    const rowHeight = 47;
    const height = Math.max(230, activities.length * rowHeight + 54);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "오늘 기록한 항목 상태 그래프");
    svg.append(node("title", {}, "오늘 기록한 항목 상태"));
    svg.append(node("text", { x: 0, y: 18, class: "chart-axis-label" }, "상태별 기록 항목 수"));

    activities.forEach((activity, index) => {
      const item = record.activities[activity.id] || { state: "none" };
      const y = 34 + index * rowHeight;
      const stateValue = item.state === "done" ? 3 : item.state === "observed" ? 2 : item.state === "condition" ? 1 : 0;
      const label = item.state === "done" ? "실천" : item.state === "observed" ? "관찰" : item.state === "condition" ? "조건" : "미기록";
      svg.append(node("text", { x: 0, y: y + 20, class: "chart-label" }, activity.category));
      svg.append(node("rect", { x: 102, y, width: 498, height: 24, rx: 12, class: "chart-track" }));
      svg.append(node("rect", {
        x: 102,
        y,
        width: stateValue * 166,
        height: 24,
        rx: 12,
        fill: activity.color,
        class: "chart-bar"
      }));
      svg.append(node("text", { x: 620, y: y + 20, class: "chart-value" }, label));
    });

    [0, 1, 2, 3].forEach((value) => {
      const x = 102 + value * 166;
      svg.append(node("line", { x1: x, y1: height - 18, x2: x, y2: height - 7, class: "chart-tick" }));
      svg.append(node("text", { x, y: height, class: "chart-axis-label", "text-anchor": "middle" }, String(value)));
    });
  }

  function renderTrend(svg, dailyStats) {
    clear(svg);
    const width = 760;
    const height = 290;
    const left = 44;
    const right = 18;
    const top = 30;
    const bottom = 42;
    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "날짜별 기록 항목 수 추세 그래프");
    svg.append(node("title", {}, "날짜별 기록 항목 수 추세"));

    [0, 1, 2, 3, 4, 5].forEach((value) => {
      const y = top + chartHeight - (value / 5) * chartHeight;
      svg.append(node("line", { x1: left, y1: y, x2: width - right, y2: y, class: "chart-grid" }));
      svg.append(node("text", { x: left - 10, y: y + 4, class: "chart-axis-label", "text-anchor": "end" }, String(value)));
    });

    if (!dailyStats.length) return;
    const pointX = (index) => dailyStats.length === 1
      ? left + chartWidth / 2
      : left + (index / (dailyStats.length - 1)) * chartWidth;
    const pointY = (value) => top + chartHeight - (Math.min(5, Math.max(0, value)) / 5) * chartHeight;
    const recordedPoints = dailyStats.map((item, index) => `${pointX(index)},${pointY(item.recorded)}`).join(" ");
    const measuredPoints = dailyStats.map((item, index) => `${pointX(index)},${pointY(item.measured)}`).join(" ");
    svg.append(node("polyline", { points: recordedPoints, class: "chart-line chart-line-primary" }));
    svg.append(node("polyline", { points: measuredPoints, class: "chart-line chart-line-secondary" }));

    dailyStats.forEach((item, index) => {
      const x = pointX(index);
      svg.append(node("circle", { cx: x, cy: pointY(item.recorded), r: 5, class: "chart-point chart-point-primary" }));
      svg.append(node("circle", { cx: x, cy: pointY(item.measured), r: 4, class: "chart-point chart-point-secondary" }));
      svg.append(node("text", { x, y: height - 16, class: "chart-axis-label", "text-anchor": "middle" }, item.day.slice(5)));
    });
  }

  global.GreenStepCharts = { renderCoverage, renderTrend };
})(window);
