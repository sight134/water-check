"use strict";

// 관측값은 scripts/update_observations.py가 생성한 공식 자료 스냅샷에서 읽는다.
let stations = {};

const indicators = {
  bod: {
    name: "BOD", full: "생물화학적 산소요구량", index: 1, reference: 1,
    intro: "미생물이 물속의 생분해성 유기물을 분해할 때 소비하는 산소의 양입니다.",
    interpretation: "BOD가 높으면 미생물의 산소 소비가 커질 가능성이 있습니다. 이 값만으로 물 전체의 상태를 판단할 수는 없습니다.",
    caution: "BOD는 생분해성 유기물과 관련된 값입니다. TOC와 같은 양으로 해석하거나 두 값을 직접 빼서 비교하지 마세요.",
    guideLead: "미생물이 유기물을 분해하며 얼마나 많은 산소를 쓰는지 보여 줍니다.",
    guideBody: "BOD는 ‘생물화학적 산소요구량’입니다. 물속 미생물이 분해할 수 있는 유기물을 처리하는 과정에서 필요한 산소량을 측정합니다. 값이 높아지면 산소를 소비하는 부담이 커질 수 있지만, 유속·수온·다른 오염물질도 함께 살펴야 합니다.",
    guideVisual: ["생분해성 유기물", "미생물의 분해", "산소 소비"],
    guideCaution: "TOC는 유기탄소의 양을 나타냅니다. 두 지표는 서로 다른 측정법과 의미를 가지므로 숫자가 비슷해도 같은 상태를 뜻하지 않습니다.",
    thresholds: [1,2,3,5,8,10], comparator: "이하"
  },
  toc: {
    name: "TOC", full: "총유기탄소", index: 2, reference: 2,
    intro: "물속 유기물에 들어 있는 탄소를 합쳐 나타낸 지표입니다.",
    interpretation: "TOC가 높아지면 유기물 관련 부담이 커졌을 수 있습니다. 유기물의 종류와 생분해성까지 이 값 하나로 알 수는 없습니다.",
    caution: "TOC는 탄소 총량, BOD는 미생물의 산소 소비량입니다. 두 값은 같은 단위라도 서로 대체할 수 없습니다.",
    guideLead: "물속 유기물에 포함된 탄소가 얼마나 있는지 알려 줍니다.",
    guideBody: "TOC는 ‘총유기탄소’입니다. 물속 유기탄소를 산화해 탄소량으로 정량합니다. 유기물 관련 수질을 살피는 데 유용하지만, 이 값만으로 어떤 유기물이 들어 있는지 또는 얼마나 잘 분해되는지는 알 수 없습니다.",
    guideVisual: ["물속 유기물", "탄소 정량", "TOC 측정값"],
    guideCaution: "BOD와 TOC는 모두 유기물과 관련되지만 측정 대상과 과정이 다릅니다. 같은 mg/L라도 동일한 농도처럼 해석하지 마세요.",
    thresholds: [2,3,4,5,6,8], comparator: "이하"
  },
  do: {
    name: "DO", full: "용존산소량", index: 3, reference: 7.5,
    intro: "물속에 녹아 있어 수생 생물이 이용할 수 있는 산소의 양입니다.",
    interpretation: "DO는 수온, 흐름, 광합성, 호흡 등의 영향을 받습니다. 값이 높다고 언제나 안전한 물이라고 단정하지 마세요.",
    caution: "조류의 과도한 광합성으로 낮에 DO가 과포화될 수도 있습니다. 시간대와 수온, 다른 지표를 함께 봐야 합니다.",
    guideLead: "물속에 녹아 있는 산소의 양을 보여 줍니다.",
    guideBody: "DO는 ‘용존산소량’입니다. 많은 수생 생물이 호흡에 이용하는 산소를 나타냅니다. 수온이 낮으면 산소가 더 잘 녹고, 조류의 광합성과 생물의 호흡에 따라 하루 중에도 달라질 수 있습니다.",
    guideVisual: ["공기·광합성", "물속 산소", "수생 생물의 호흡"],
    guideCaution: "DO가 매우 높아도 조류 대발생으로 낮에 과포화된 결과일 수 있습니다. 높은 DO만으로 하천 전체가 안전하다고 판단하지 마세요.",
    thresholds: [7.5,5,5,5,2,2], comparator: "이상"
  }
};

const gradeColors = ["#0ea5e9", "#06b6d4", "#10b981", "#f59e0b", "#f97316", "#ef4444", "#b91c1c"];
const gradeLabels = ["Ia 매우 좋음", "Ib 좋음", "II 약간 좋음", "III 보통", "IV 약간 나쁨", "V 나쁨", "VI 매우 나쁨"];
const $ = (selector) => document.querySelector(selector);
const fmt = (value, digits = 1) => Number(value).toFixed(digits);

function navigate() {
  const name = ["home", "data", "guide", "simulation"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
  document.querySelectorAll(".page").forEach(page => { page.hidden = page.id !== name; });
  document.querySelectorAll("[data-nav]").forEach(link => {
    const active = link.dataset.nav === name;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  });
  $("#mobile-nav").hidden = true;
  $("#menu-toggle").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "instant" });
}

function gradeFor(key, value) {
  if (key === "do") {
    if (value >= 7.5) return { index: 0, label: "Ia 기준값 범위" };
    if (value >= 5) return { index: 2, label: "Ib–III 기준값 범위" };
    if (value >= 2) return { index: 4, label: "IV–V 기준값 범위" };
    return { index: 6, label: "VI 기준값 범위" };
  }
  const index = indicators[key].thresholds.findIndex(limit => value <= limit);
  const safeIndex = index < 0 ? 6 : index;
  return { index: safeIndex, label: `${gradeLabels[safeIndex]} 기준값 범위` };
}

function chartMarkup(data, options = {}) {
  const { maxX = data.length - 1, maxY: explicitMax, labels, reference, referenceLabel, simulated = false } = options;
  const width = 700, height = 280, left = 52, right = 22, top = 22, bottom = 44;
  const plotW = width - left - right, plotH = height - top - bottom;
  const maxValue = Math.max(...data.map(point => point.y), reference || 0, .01);
  const maxY = explicitMax || Math.ceil(maxValue * 1.18 * 2) / 2;
  const x = value => left + (value / (maxX || 1)) * plotW;
  const y = value => top + (1 - value / maxY) * plotH;
  const path = data.map((point, index) => `${index ? "L" : "M"} ${x(point.x).toFixed(2)} ${y(point.y).toFixed(2)}`).join(" ");
  const fill = `${path} L ${x(data[data.length - 1].x)} ${y(0)} L ${x(data[0].x)} ${y(0)} Z`;
  const grids = [0, .25, .5, .75, 1].map(fraction => {
    const value = maxY * fraction;
    return `<line class="chart-grid" x1="${left}" x2="${width - right}" y1="${y(value)}" y2="${y(value)}"/><text class="chart-axis" x="${left - 9}" y="${y(value) + 4}" text-anchor="end">${fmt(value, maxY >= 10 ? 0 : 1)}</text>`;
  }).join("");
  const ticks = (labels || []).map((label, index) => `<text class="chart-axis" x="${x(index * maxX / Math.max(1, labels.length - 1))}" y="${height - 14}" text-anchor="middle">${label}</text>`).join("");
  const refLine = reference !== undefined ? `<line class="chart-ref" x1="${left}" x2="${width - right}" y1="${y(reference)}" y2="${y(reference)}"/><text class="chart-ref-label" x="${width-right-5}" y="${y(reference)-7}" text-anchor="end">${referenceLabel}</text>` : "";
  const points = simulated ? "" : data.map(point => `<circle class="chart-point" cx="${x(point.x)}" cy="${y(point.y)}" r="5" tabindex="0" role="img" aria-label="${point.label}: ${fmt(point.y)} mg/L"><title>${point.label}: ${fmt(point.y)} mg/L</title></circle>`).join("");
  const observedMarker = simulated && data.length ? `<circle cx="${x(data[data.length-1].x)}" cy="${y(data[data.length-1].y)}" r="6" fill="#fff" stroke="#0284c7" stroke-width="3"/>` : "";
  const title = simulated ? "시간에 따른 계산 농도 곡선" : "날짜별 실측 농도 그래프";
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" preserveAspectRatio="xMidYMid meet"><title>${title}</title>${grids}${refLine}<path class="chart-fill" d="${fill}"/><path class="chart-line" d="${path}"/>${points}${observedMarker}${ticks}</svg>`;
}

function updateStations() {
  const selected = Object.entries(stations).filter(([, station]) => station.riverId === $("#river-select").value);
  $("#station-select").replaceChildren(...selected.map(([id, station]) => new Option(station.station, id)));
  updateData();
}

function updateData() {
  const station = stations[$("#station-select").value];
  if (!station || station.values.length < 2) {
    $("#metric-location").textContent = "조회 가능한 자료 없음";
    $("#metric-value").textContent = "—";
    $("#metric-date").textContent = "";
    $("#metric-change").textContent = "";
    $("#metric-context").textContent = "지점과 자료 기간을 다시 확인해 주세요.";
    $("#data-chart").textContent = "조회 가능한 자료 없음";
    $("#data-rows").textContent = "";
    return;
  }
  const key = $("#indicator-select").value;
  const indicator = indicators[key];
  const rows = station.values;
  $("#filter-note").textContent = `${rows.length}회 채수 · 단위 mg/L`;
  const latest = rows[rows.length - 1], previous = rows[rows.length - 2];
  const value = latest[indicator.index], delta = value - previous[indicator.index];
  $("#metric-location").textContent = `${station.river} · ${station.station} · ${indicator.name}`;
  $("#metric-value").textContent = fmt(value);
  $("#metric-date").textContent = `채수일 ${latest[0]} · 단일 채수값`;
  $("#metric-change").innerHTML = `<strong>${delta > 0 ? "+" : ""}${fmt(delta)} mg/L</strong><span>이전 채수(${previous[0].slice(5)}) 대비</span>`;
  $("#metric-context").textContent = indicator.interpretation;
  $("#data-chart-title").textContent = `${indicator.name} 월별 변화`;
  const chartData = rows.map((row, index) => ({ x: index, y: row[indicator.index], label: row[0] }));
  const labels = rows.map((row, index) => [0, 2, 4, 6, 8, 11].includes(index) ? row[0].slice(2, 7).replace("-", ".") : "");
  $("#data-chart").innerHTML = chartMarkup(chartData, { labels, reference: indicator.reference, referenceLabel: `Ia 참고 ${indicator.comparator} ${indicator.reference}` });
  $("#data-rows").innerHTML = [...rows].reverse().map(row => `<tr><td>${row[0]}</td><td>${station.station} (${station.river})</td><td>${indicator.name}</td><td>${fmt(row[indicator.index])} mg/L</td></tr>`).join("");
  $("#interpret-title").textContent = `${indicator.name} · ${indicator.full}`;
  $("#interpret-body").textContent = indicator.intro;
  const grade = gradeFor(key, value);
  $("#tier-box").innerHTML = `<span class="tier-caption">하천 생활환경기준 · 선택한 지표만 비교</span><strong>${grade.label}</strong><span class="tier-caption">${fmt(value)} mg/L · ${key === "do" ? "DO 단독 수치" : indicator.name + " 단독 수치"}</span><div class="tier-bar">${gradeColors.map((color, index) => `<span style="background:${color};opacity:${index === grade.index ? 1 : .42}"></span>`).join("")}</div><div class="tier-marker">${key === "do" ? "DO는 여러 등급의 기준값이 같아 단독으로 구분할 수 없습니다." : "하천 전체 등급 판정이 아닙니다."}</div>`;
  $("#interpret-caution").textContent = indicator.caution;
}

function selectGuide(key) {
  const info = indicators[key];
  document.querySelectorAll(".guide-tabs button").forEach(button => {
    const selected = button.dataset.indicator === key;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  const selectedTab = $(`#tab-${key}`);
  $("#guide-panel").setAttribute("aria-labelledby", selectedTab.id);
  const standards = key === "do" ? ["≥ 7.5", "≥ 5.0", "≥ 5.0", "≥ 5.0", "≥ 2.0", "≥ 2.0", "< 2.0"] : [...info.thresholds.map(n => `≤ ${fmt(n)}`), `> ${fmt(info.thresholds[5])}`];
  $("#guide-panel").innerHTML = `<div class="guide-grid"><article class="card guide-card"><span class="label-caps">${info.name} / ${info.full}</span><h2>${info.full}이란?</h2><p class="guide-lead">${info.guideLead}</p><p>${info.guideBody}</p><div class="guide-visual">${info.guideVisual.map((item, index) => `${index ? "<b aria-hidden=\"true\">›</b>" : ""}<span>${item}</span>`).join("")}</div><div class="guide-caution"><strong>해석할 때 주의하세요</strong><p>${info.guideCaution}</p></div></article><aside class="card guide-card"><span class="label-caps">RIVER STANDARD</span><h2>하천 생활환경기준</h2><p>${info.name} 단독 측정값을 기준표의 수치 범위에 대조해 볼 수 있습니다. 아래 값은 전체 수질 등급이나 용수 적합성 판정이 아닙니다.</p><div class="standard-list">${gradeLabels.map((label, index) => `<div class="standard-item"><b style="color:${gradeColors[index]}">${label}</b><span>${standards[index]} mg/L</span></div>`).join("")}</div><p class="guide-note">출처: 환경정책기본법 시행령 별표 1, 하천 생활환경기준. DO는 Ib·II·III 및 IV·V의 수치가 같습니다.</p><a class="inline-link" href="https://www.law.go.kr/LSW/flDownload.do?flSeq=169584645" target="_blank" rel="noopener noreferrer">기준 원문 확인 ↗</a></aside></div>`;
}

function simValues() {
  const fields = [["c0", 0, 100, "초기 농도"], ["k", 0, 2, "반응속도상수"], ["t", 0, 30, "계산 기간"]];
  const values = {};
  for (const [key, min, max, label] of fields) {
    const input = $(`#${key}-number`);
    const value = Number(input.value);
    if (input.value.trim() === "" || !Number.isFinite(value) || value < min || value > max) {
      return { error: `${label}은(는) ${min}부터 ${max} 사이의 유한한 숫자로 입력해 주세요.` };
    }
    values[key] = value;
  }
  return values;
}

function updateSimulation(showError = false) {
  const values = simValues();
  if (values.error) {
    if (showError) { $("#sim-error").textContent = values.error; $("#sim-error").hidden = false; }
    return false;
  }
  $("#sim-error").hidden = true;
  const { c0, k, t } = values;
  const result = c0 * Math.exp(-k * t);
  const drop = c0 === 0 ? 0 : (1 - result / c0) * 100;
  $("#result-time").textContent = `${fmt(t)}일 후 계산 농도`;
  $("#result-value").textContent = fmt(result, 2);
  $("#result-drop").textContent = `−${fmt(drop, 1)}%`;
  $("#result-initial").textContent = `${fmt(c0, 2)} mg/L`;
  $("#result-half").textContent = k === 0 ? "감소하지 않음" : `${fmt(Math.log(2) / k, 2)} day`;
  const points = Array.from({ length: 81 }, (_, index) => ({ x: t * index / 80, y: c0 * Math.exp(-k * t * index / 80) }));
  const labels = Array.from({ length: 5 }, (_, index) => `${fmt(t * index / 4, t < 4 ? 1 : 0)}일`);
  $("#sim-chart").innerHTML = chartMarkup(points, { maxX: t || 1, maxY: Math.max(c0 * 1.15, 1), labels, simulated: true });
  return true;
}

function bindSimulation() {
  for (const key of ["c0", "k", "t"]) {
    const range = $(`#${key}-range`), number = $(`#${key}-number`);
    range.addEventListener("input", () => { number.value = range.value; updateSimulation(); });
    number.addEventListener("input", () => {
      const value = Number(number.value);
      if (number.value.trim() !== "" && Number.isFinite(value) && value >= Number(number.min) && value <= Number(number.max)) {
        range.value = number.value;
        updateSimulation();
      }
    });
  }
  document.querySelectorAll("[data-k]").forEach(button => button.addEventListener("click", () => {
    $("#k-number").value = $("#k-range").value = button.dataset.k;
    updateSimulation();
  }));
  $("#sim-form").addEventListener("submit", event => { event.preventDefault(); updateSimulation(true); });
  $("#sim-reset").addEventListener("click", () => {
    for (const [key, value] of Object.entries({ c0: 10, k: .2, t: 5 })) $(`#${key}-number`).value = $(`#${key}-range`).value = value;
    updateSimulation();
  });
  updateSimulation();
}

function renderHeroChart() {
  const station = stations["노량진"];
  if (!station) return;
  const data = station.values.map((row, index) => ({ x: index, y: row[1] }));
  const labels = station.values.map((row, index) => [0, 2, 4, 6, 8, 11].includes(index) ? row[0].slice(2, 7).replace("-", ".") : "");
  $("#hero-chart").innerHTML = chartMarkup(data, { labels });
  $("#hero-latest").textContent = fmt(station.values[station.values.length - 1][1]);
  $("#hero-date").textContent = `${station.values[station.values.length - 1][0]} 채수값 · 서울시 일반측정망`;
}

async function loadObservations() {
  try {
    const response = await fetch("./observations.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (!Array.isArray(payload.stations) || payload.stations.length === 0) throw new Error("자료 형식 오류");
    stations = Object.fromEntries(payload.stations.map(site => [site.id, {
      riverId: site.riverId,
      river: site.river,
      station: site.station,
      values: site.observations.map(row => [row.date, row.bod, row.toc, row.do])
    }]));
    const rivers = [...new Map(payload.stations.map(site => [site.riverId, site.river])).entries()];
    $("#river-select").replaceChildren(...rivers.map(([id, name]) => new Option(name, id)));
    $("#data-period").textContent = `${payload.periodStart.replace("-", ".")} — ${payload.periodEnd.replace("-", ".")}`;
    $("#source-retrieved").textContent = new Date(payload.retrievedAt).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
    updateStations();
    renderHeroChart();
  } catch (error) {
    $("#data-banner-title").textContent = "관측자료를 불러오지 못했습니다";
    $("#data-banner-body").textContent = "잠시 후 다시 열어 주세요. 원자료는 서울시 물순환정보 공개시스템에서 확인할 수 있습니다.";
    $("#river-select").disabled = true;
    $("#station-select").disabled = true;
    $("#indicator-select").disabled = true;
    updateData();
    console.error("Water Check 관측자료 로드 실패", error);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  window.addEventListener("hashchange", navigate);
  $("#menu-toggle").addEventListener("click", () => {
    const nav = $("#mobile-nav"); nav.hidden = !nav.hidden;
    $("#menu-toggle").setAttribute("aria-expanded", String(!nav.hidden));
  });
  $("#river-select").addEventListener("change", updateStations);
  $("#station-select").addEventListener("change", updateData);
  $("#indicator-select").addEventListener("change", updateData);
  document.querySelectorAll(".guide-tabs button").forEach(button => button.addEventListener("click", () => selectGuide(button.dataset.indicator)));
  $(".guide-tabs").addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const keys = ["bod", "toc", "do"];
    const current = keys.findIndex(key => $(`#tab-${key}`).getAttribute("aria-selected") === "true");
    const next = (current + (event.key === "ArrowRight" ? 1 : 2)) % 3;
    selectGuide(keys[next]); $(`#tab-${keys[next]}`).focus(); event.preventDefault();
  });
  selectGuide("bod"); bindSimulation(); navigate();
  await loadObservations();
});
