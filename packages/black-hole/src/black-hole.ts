import {
  bounce,
  coast,
  drift,
  fall,
  massLeft,
  orbit,
  progressWhenLost,
  radiusOf,
  SHADOW,
} from './gravity.ts';
import type { Body, Hole, Point } from './gravity.ts';
import { createLens } from './lens.ts';
import { createLetters } from './letters.ts';
import type { Letter, Placed } from './letters.ts';

export type BlackHoleOptions = {
  /** 曲げて、文字を飲み込む相手。中に position: fixed の要素があると、かけているあいだ基準が変わる */
  page: HTMLElement;
  /** 穴が動ける範囲。落ちる文字もこの中に描くので、画面に固定し、overflow を隠さない */
  arena: HTMLElement;
  /** 穴の名前。読み上げで、動かし方を伝える */
  label: string;
  /** 放つ前に飲み込んでいた文字の数 */
  mass: number;
  /** 飲み込んだ文字の数が変わったとき */
  onMassChange: (mass: number) => void;
  /** 蒸発し終え、文字が全部戻ったとき */
  onVanish: () => void;
};

export type BlackHole = {
  /** 穴を縮め、飲み込んだ文字を1字ずつ元の場所へ返す */
  evaporate: () => void;
  /** その場で片付け、文字を全部戻す */
  remove: () => void;
};

type Flight = {
  letter: Letter;
  element: HTMLElement;
  width: number;
  height: number;
  seconds: number;
} & ({ kind: 'falling'; body: Body } | { kind: 'returning'; from: Point });

type Evaporation = {
  seconds: number;
  duration: number;
  mass: number;
  radius: number;
  // まだ返していない文字と、返す時刻。早い順
  departures: Array<{ letter: Letter; at: number }>;
};

const FASTEST = 1400;
const PUSH = 120;
const NUDGE = 24;
const RETURN_SECONDS = 1.1;
// 蒸発の終わりには文字が一度に帰る。これより多いぶんは飛ばさず、その場に戻す
const MOST_FLIGHTS = 240;

const ARROWS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

const draw = (
  { element, width, height }: Flight,
  at: Point,
  origin: Point,
  {
    angle = 0,
    long = 1,
    thin = 1,
  }: { angle?: number; long?: number; thin?: number },
): void => {
  const x = at.x - origin.x - width / 2;
  const y = at.y - origin.y - height / 2;
  element.style.transform = `translate(${x}px, ${y}px) rotate(${angle}rad) scale(${long}, ${thin}) rotate(${-angle}rad)`;
};

const isOnScreen = ({ top, bottom }: DOMRect): boolean =>
  bottom > 0 && top < window.innerHeight;

/** ページにブラックホールを放つ */
export const releaseBlackHole = ({
  page,
  arena,
  label,
  mass: startingMass,
  onMassChange,
  onVanish,
}: BlackHoleOptions): BlackHole => {
  const sky = document.createElement('div');
  sky.className = 'black-hole-sky';
  sky.ariaHidden = 'true';
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'black-hole';
  handle.ariaLabel = label;
  arena.append(sky, handle);
  const lens = createLens(page, sky);
  const letters = createLetters(page);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const listening = new AbortController();

  let bounds = arena.getBoundingClientRect();
  let body: Body = {
    x: bounds.width / 2,
    y: bounds.height / 2,
    vx: 0,
    vy: 0,
  };
  let grip: { dx: number; dy: number; at: number; moved: number } | null = null;
  let isTouched = false;
  let seconds = 0;
  let radius = 0;
  let heat = 0;
  let mass = startingMass;
  let swallowed: Letter[] = [];
  let flights: Flight[] = [];
  let evaporation: Evaporation | null = null;
  let previous: number | null = null;
  let frame = 0;

  const setMass = (next: number): void => {
    if (next === mass) return;
    mass = next;
    onMassChange(mass);
  };

  const swallow = (letter: Letter): void => {
    swallowed.push(letter);
    heat = Math.min(1, heat + 0.12);
    setMass(mass + 1);
  };

  const lift = ({ letter, rect }: Placed): Omit<Flight, 'kind'> => {
    const element = document.createElement('span');
    element.className = 'black-hole-letter';
    element.textContent = letter.text;
    if (letter.node.parentElement !== null) {
      const { color, fontFamily, fontSize, fontStyle, fontWeight } =
        getComputedStyle(letter.node.parentElement);
      Object.assign(element.style, {
        color,
        fontFamily,
        fontSize,
        fontStyle,
        fontWeight,
      });
    }
    element.style.lineHeight = `${rect.height}px`;
    sky.append(element);
    return {
      letter,
      element,
      width: rect.width,
      height: rect.height,
      seconds: 0,
    };
  };

  const eat = (hole: Hole): void => {
    // 測ることと書くことを交互にすると、1字ごとにレイアウトが走る。先に全部見つけてから動かす
    const found = letters.near({ ...hole, radius: hole.radius * 1.05 });
    for (const placed of found) {
      const { letter, rect } = placed;
      letters.hide(letter);
      if (calm.matches) {
        swallow(letter);
      } else {
        const at = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        flights.push({
          ...lift(placed),
          kind: 'falling',
          body: orbit(at, hole),
        });
      }
    }
  };

  const fly = (hole: Hole, origin: Point, dt: number): void => {
    const homes = flights.map((flight) =>
      flight.kind === 'returning' ? letters.locate(flight.letter) : null,
    );
    flights = flights.filter((flight, index) => {
      flight.seconds += dt;
      if (flight.kind === 'falling') {
        flight.body = fall(flight.body, hole, dt);
        const dx = hole.x - flight.body.x;
        const dy = hole.y - flight.body.y;
        const distance = Math.hypot(dx, dy) + 1;
        if (distance < hole.radius * 0.4 || flight.seconds > 9) {
          flight.element.remove();
          swallow(flight.letter);
          return false;
        }
        const stretch = Math.min(1, (hole.radius * 0.5) / distance);
        draw(flight, flight.body, origin, {
          angle: Math.atan2(dy, dx),
          long: 1 + stretch * 1.1,
          thin: 1 - stretch * 0.6,
        });
        return true;
      }
      const home = homes[index] ?? null;
      const progress = flight.seconds / RETURN_SECONDS;
      if (home === null || progress >= 1) {
        flight.element.remove();
        letters.show(flight.letter);
        return false;
      }
      const { from } = flight;
      const dx = home.x + home.width / 2 - from.x;
      const dy = home.y + home.height / 2 - from.y;
      const eased = 1 - (1 - progress) ** 3;
      // まっすぐ帰さず、進む向きの横へふくらませる
      const sway =
        (Math.sin(progress * Math.PI) * 50) / (Math.hypot(dx, dy) + 1);
      const at = {
        x: from.x + dx * eased - dy * sway,
        y: from.y + dy * eased + dx * sway,
      };
      const size = 0.3 + 0.7 * eased;
      draw(flight, at, origin, { long: size, thin: size });
      return true;
    });
  };

  const depart = (letter: Letter, from: Point): void => {
    const rect = letters.locate(letter);
    if (rect === null || !isOnScreen(rect) || flights.length >= MOST_FLIGHTS) {
      letters.show(letter);
      return;
    }
    flights.push({ ...lift({ letter, rect }), kind: 'returning', from });
  };

  const remove = (): void => {
    cancelAnimationFrame(frame);
    listening.abort();
    lens.remove();
    letters.remove();
    sky.remove();
    handle.remove();
  };

  const shrink = (now: Evaporation, hole: Point, dt: number): void => {
    now.seconds += dt;
    const progress = Math.min(1, now.seconds / now.duration);
    const left = massLeft(progress);
    radius = now.radius * Math.sqrt(left);
    heat = 1;
    setMass(Math.round(now.mass * left));
    while ((now.departures[0]?.at ?? Infinity) <= progress) {
      const next = now.departures.shift();
      if (next !== undefined) depart(next.letter, hole);
    }
  };

  const move = (dt: number): void => {
    seconds += dt;
    if (evaporation === null) {
      const shorter = Math.min(bounds.width, bounds.height);
      const goal = radiusOf({
        base: Math.min(72, shorter * 0.16),
        mass,
        limit: shorter * 0.34,
      });
      radius += (goal - radius) * Math.min(1, dt * 3);
      heat = Math.max(0, heat - dt * 1.4);
    }
    if (grip === null && !calm.matches) {
      body = isTouched
        ? coast(body, dt)
        : coast({ ...body, ...drift(seconds, bounds) }, dt);
    }
    body = bounce(body, radius * SHADOW, bounds);
  };

  const render = (origin: Point, hole: Hole): void => {
    const shadow = radius * SHADOW;
    handle.style.setProperty('--black-hole-size', `${shadow * 2}px`);
    handle.style.setProperty('--black-hole-heat', heat.toFixed(3));
    handle.style.transform = `translate(${body.x - shadow}px, ${body.y - shadow}px)`;
    lens.place(
      { x: hole.x - origin.x, y: hole.y - origin.y, radius },
      {
        x: -origin.x,
        y: -origin.y,
        width: window.innerWidth,
        height: window.innerHeight,
      },
    );
  };

  const tick = (time: number): void => {
    // 裏に回って止まっていたあいだの時間は進めない
    const dt = Math.min((time - (previous ?? time)) / 1000, 0.05);
    previous = time;
    bounds = arena.getBoundingClientRect();
    const origin = page.getBoundingClientRect();
    move(dt);
    const hole = { x: bounds.x + body.x, y: bounds.y + body.y, radius };
    if (evaporation === null) {
      eat(hole);
    } else {
      shrink(evaporation, hole, dt);
    }
    fly(hole, bounds, dt);
    render(origin, hole);
    if (
      evaporation !== null &&
      evaporation.seconds >= evaporation.duration &&
      flights.length === 0
    ) {
      remove();
      onVanish();
      return;
    }
    frame = requestAnimationFrame(tick);
  };

  const listen = <Name extends keyof HTMLElementEventMap>(
    name: Name,
    listener: (event: HTMLElementEventMap[Name]) => void,
  ): void => {
    handle.addEventListener(name, listener, { signal: listening.signal });
  };

  listen('pointerdown', (event) => {
    if (event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    grip = {
      dx: body.x - event.clientX,
      dy: body.y - event.clientY,
      at: event.timeStamp,
      moved: 0,
    };
    isTouched = true;
    body = { ...body, vx: 0, vy: 0 };
  });

  listen('pointermove', (event) => {
    if (grip === null) return;
    const x = event.clientX + grip.dx;
    const y = event.clientY + grip.dy;
    const dt = Math.max(0.004, (event.timeStamp - grip.at) / 1000);
    grip.at = event.timeStamp;
    grip.moved += Math.hypot(x - body.x, y - body.y);
    // 指の速さは1回ごとに大きく揺れるので、ならしてから投げる速さにする
    body = {
      x,
      y,
      vx: body.vx + ((x - body.x) / dt - body.vx) * 0.35,
      vy: body.vy + ((y - body.y) / dt - body.vy) * 0.35,
    };
  });

  // 直前まで動かしていれば、その勢いで投げる。つかんだまま止めてから放せば、そこに置く
  listen('lostpointercapture', (event) => {
    if (grip === null) return;
    const speed = Math.hypot(body.vx, body.vy);
    const isPlaced = event.timeStamp - grip.at > 90 || calm.matches;
    const keep = isPlaced ? 0 : Math.min(1, FASTEST / (speed + 1));
    body = { ...body, vx: body.vx * keep, vy: body.vy * keep };
    grip = null;
  });

  const push = ({ x, y }: Point): void => {
    isTouched = true;
    body = calm.matches
      ? { ...body, x: body.x + x * NUDGE, y: body.y + y * NUDGE }
      : { ...body, vx: body.vx + x * PUSH, vy: body.vy + y * PUSH };
  };

  listen('keydown', (event) => {
    const direction = ARROWS[event.key];
    if (direction === undefined) return;
    event.preventDefault();
    push(direction);
  });

  // 引きずれない人のために、押すだけでも動かせるようにする。押した側と反対へ逃げる
  let dragged = 0;
  listen('pointerup', () => {
    dragged = grip?.moved ?? 0;
  });
  listen('click', (event) => {
    if (event.detail > 0 && dragged > 5) return;
    const angle =
      event.detail === 0
        ? Math.random() * 2 * Math.PI
        : Math.atan2(
            bounds.y + body.y - event.clientY,
            bounds.x + body.x - event.clientX,
          );
    push({ x: Math.cos(angle) * 2, y: Math.sin(angle) * 2 });
  });

  frame = requestAnimationFrame(tick);

  return {
    evaporate: () => {
      if (evaporation !== null) return;
      for (const flight of flights) {
        if (flight.kind === 'falling') flight.element.remove();
      }
      const falling = flights.flatMap((flight) =>
        flight.kind === 'falling' ? [flight] : [],
      );
      flights = [];
      for (const { letter, body: from } of falling) depart(letter, from);
      const leaving = calm.matches ? [] : swallowed;
      if (calm.matches) for (const letter of swallowed) letters.show(letter);
      swallowed = [];
      evaporation = {
        seconds: 0,
        duration: calm.matches ? 0 : Math.min(3, 0.8 + mass * 0.02),
        mass,
        radius,
        departures: leaving
          .map((letter) => ({ letter, order: Math.random() }))
          .toSorted((a, b) => a.order - b.order)
          .map(({ letter }, index) => ({
            letter,
            at: progressWhenLost(index / leaving.length),
          })),
      };
    },
    remove,
  };
};
