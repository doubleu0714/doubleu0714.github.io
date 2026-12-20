/**
 * 글 안 SVG 애니메이션(figure.dg)에 재생 컨트롤을 붙입니다.
 * - 기본은 지금처럼 자동 반복 재생
 * - "이전/다음"을 누르면 수동 모드로 바뀌어 한 단계씩 볼 수 있음
 * - "자동 재생"을 누르면 처음부터 다시 자동 재생
 *
 * 단계는 그림 안의 클래스에서 자동으로 뽑습니다.
 * - dg-on-N: N 값마다 한 단계 (N이 작은 것부터)
 * - dg-cover / dg-playhead(타임라인): 한 칸(40px)마다 한 단계.
 *   칸 수는 figure의 data-dg-cells로 바꿀 수 있음(기본 12칸)
 */

const STEP_CLASS = /^dg-on-(\d+)$/;
const CELL_PX = 40;
const COVER_END_PX = 560; // diagrams.css의 dg-uncover 마지막 위치

type Player = {
  total: number; // 마지막 단계 번호 (0단계 = 시작 장면)
  render: (step: number) => void;
  autoStep: () => number; // 자동 재생 중 지금 보이는 단계
};

function cssAnimationProgress(el: Element | null): number | null {
  if (!el || typeof el.getAnimations !== "function") return null;
  const anim = el.getAnimations()[0];
  if (!anim) return null;
  const duration = Number(anim.effect?.getComputedTiming().duration);
  const time = Number(anim.currentTime);
  if (!duration || Number.isNaN(time)) return null;
  return (time % duration) / duration;
}

function stepPlayer(figure: HTMLElement): Player | null {
  const items = Array.from(figure.querySelectorAll<SVGElement>(".dg-on"));
  const byEl = new Map<SVGElement, number>();
  for (const el of items) {
    for (const cls of Array.from(el.classList)) {
      const m = STEP_CLASS.exec(cls);
      if (m) byEl.set(el, Number(m[1]));
    }
  }
  const thresholds = Array.from(new Set(byEl.values())).sort((a, b) => a - b);
  if (thresholds.length === 0) return null;

  return {
    total: thresholds.length,
    render(step) {
      const limit = step === 0 ? -1 : thresholds[step - 1];
      byEl.forEach((n, el) => el.classList.toggle("dg-shown", n <= limit));
    },
    autoStep() {
      const p = cssAnimationProgress(items[0]);
      if (p === null || p > 0.94) return 0;
      return thresholds.filter(n => n <= p * 100).length;
    },
  };
}

function timelinePlayer(figure: HTMLElement): Player | null {
  const cover = figure.querySelector<SVGElement>(".dg-cover");
  if (!cover) return null;
  const playhead = figure.querySelector<SVGElement>(".dg-playhead");
  const cells = Number(figure.dataset.dgCells) || 12;
  const total = cells + 1; // 마지막 단계는 결과(총 몇 칸)까지 모두 공개

  return {
    total,
    render(step) {
      const x = step === total ? COVER_END_PX : step * CELL_PX;
      cover.style.transform = `translateX(${x}px)`;
      if (playhead) {
        playhead.style.transform = `translateX(${Math.min(step, cells) * CELL_PX}px)`;
        playhead.style.opacity = step === total ? "0" : "1";
      }
    },
    autoStep() {
      const p = cssAnimationProgress(cover);
      if (p === null) return 0;
      if (p >= 0.83) return total;
      return Math.min(cells, Math.floor((p / 0.8) * cells));
    },
  };
}

function clearTimeline(figure: HTMLElement) {
  figure
    .querySelectorAll<SVGElement>(".dg-cover, .dg-playhead")
    .forEach(el => el.removeAttribute("style"));
}

function makeButton(label: string, text: string, cls: string) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `dg-btn ${cls}`;
  b.setAttribute("aria-label", label);
  b.textContent = text;
  return b;
}

function setupFigure(figure: HTMLElement) {
  if (figure.dataset.dgPlayer) return;
  const player = timelinePlayer(figure) ?? stepPlayer(figure);
  if (!player) return;
  figure.dataset.dgPlayer = "on";

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const bar = document.createElement("div");
  bar.className = "dg-controls";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "그림 재생 조작");

  const prev = makeButton("이전 단계", "◀ 이전", "dg-prev");
  const status = document.createElement("span");
  status.className = "dg-status";
  status.setAttribute("aria-live", "polite");
  const next = makeButton("다음 단계", "다음 ▶", "dg-next");
  const auto = makeButton(
    reduceMotion ? "완성된 그림 보기" : "자동 재생",
    reduceMotion ? "전체 보기" : "자동 재생",
    "dg-auto"
  );
  bar.append(prev, status, next, auto);

  const svg = figure.querySelector("svg");
  if (svg?.nextSibling) figure.insertBefore(bar, svg.nextSibling);
  else figure.append(bar);

  let step: number | null = null; // null = 자동 재생 중

  function update() {
    if (step === null) {
      status.textContent = reduceMotion ? "완성된 그림" : "자동 재생 중";
      prev.disabled = false;
      next.disabled = false;
      auto.disabled = true;
      return;
    }
    status.textContent = `${step} / ${player!.total} 단계`;
    prev.disabled = step === 0;
    next.disabled = step === player!.total;
    auto.disabled = false;
  }

  function goTo(target: number) {
    step = Math.max(0, Math.min(player!.total, target));
    figure.classList.add("dg-manual");
    player!.render(step);
    update();
  }

  prev.addEventListener("click", () => {
    const from = step ?? (reduceMotion ? player.total : player.autoStep());
    goTo(from - 1);
  });
  next.addEventListener("click", () => {
    // 자동 재생에서 넘어오면 지금 보이던 장면의 다음 단계부터
    const from = step ?? (reduceMotion ? 0 : player.autoStep());
    goTo(from + 1);
  });
  auto.addEventListener("click", () => {
    step = null;
    figure.classList.remove("dg-manual");
    figure.querySelectorAll(".dg-shown").forEach(el => {
      el.classList.remove("dg-shown");
    });
    clearTimeline(figure);
    update();
    next.focus();
  });

  update();
}

function init() {
  document.querySelectorAll<HTMLElement>("figure.dg").forEach(setupFigure);
}

document.addEventListener("astro:page-load", init);
export {};
