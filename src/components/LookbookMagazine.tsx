/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import blackWhite from '../assets/images/lookbook/black-white.webp';
import cover from '../assets/images/lookbook/cover.webp';
import creamBlue from '../assets/images/lookbook/cream-blue.webp';
import creamWashed from '../assets/images/lookbook/cream-washed.webp';
import creamWhite from '../assets/images/lookbook/cream-white.webp';
import crew from '../assets/images/lookbook/crew.webp';
import figureHat from '../assets/images/lookbook/figure-hat.webp';
import figure from '../assets/images/lookbook/figure.webp';
import flameAirport from '../assets/images/lookbook/flame-airport.webp';
import flameBlue from '../assets/images/lookbook/flame-blue.webp';
import flamePieces from '../assets/images/lookbook/flame-pieces.webp';
import flamePortrait from '../assets/images/lookbook/flame-portrait.webp';
import flameTurn from '../assets/images/lookbook/flame-turn.webp';
import painting from '../assets/images/lookbook/painting.webp';
import raceCrosswalk from '../assets/images/lookbook/race-crosswalk.webp';
import raceStand from '../assets/images/lookbook/race-stand.webp';
import raceWalk from '../assets/images/lookbook/race-walk.webp';
import shortsGym from '../assets/images/lookbook/shorts-gym.webp';
import shortsTan from '../assets/images/lookbook/shorts-tan.webp';
import shortsTeal from '../assets/images/lookbook/shorts-teal.webp';
import sixLeft from '../assets/images/lookbook/six-left.webp';
import sixRight from '../assets/images/lookbook/six-right.webp';
import snakeCrop from '../assets/images/lookbook/snake-crop.webp';
import snakeFur from '../assets/images/lookbook/snake-fur.webp';
import snakeTee from '../assets/images/lookbook/snake-tee.webp';
import suitNecklace from '../assets/images/lookbook/suit-necklace.webp';
import suv from '../assets/images/lookbook/suv.webp';
import tanShirt from '../assets/images/lookbook/tan-shirt.webp';
import tigerAirport from '../assets/images/lookbook/tiger-airport.webp';
import tigerCar from '../assets/images/lookbook/tiger-car.webp';
import tigerDetails from '../assets/images/lookbook/tiger-details.webp';
import tigerHoodie from '../assets/images/lookbook/tiger-hoodie.webp';
import titansPants from '../assets/images/lookbook/titans-pants.webp';
import titansShorts from '../assets/images/lookbook/titans-shorts.webp';
import tsuCap from '../assets/images/lookbook/tsu-cap.webp';
import tsu from '../assets/images/lookbook/tsu.webp';
import fallWinter from '../assets/images/lookbook_cover_fw_768.webp';
import logo from '../assets/images/wclub_storefront_logo.webp';

interface LookbookMagazineProps {
  onClose: () => void;
  /** The fans' saved fits and voting, from the last page */
  onOpenFanFits: () => void;
  /** Dress-Up, from the last page */
  onDressUp?: () => void;
  onTurn?: () => void;
}

/** Shown when a page is wider than this, two at a time like a real magazine lying open */
const SPREAD_FROM = 760;
const TURN_MS = 620;
const PAPER = '#F6F6F2';
const INK = '#0B0B0B';

const Tab: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <span
    className={`inline-block bg-black text-white font-extrabold uppercase leading-none px-[2.6cqw] py-[1.8cqw] text-[4cqw] ${className}`}
  >
    {children}
  </span>
);

/** One picture to the edges of the page */
const Photo: React.FC<{ src: string; alt: string; label?: string; at?: 'left' | 'right' }> = ({ src, alt, label, at = 'left' }) => (
  <>
    <img src={src} alt={alt} draggable={false} decoding="async" className="absolute inset-0 w-full h-full object-cover" />
    {label && <Tab className={`absolute top-[4cqw] ${at === 'left' ? 'left-[4cqw]' : 'right-[4cqw]'}`}>{label}</Tab>}
  </>
);

/** Pictures in ruled boxes, like the ones on the cover */
const Boxed: React.FC<{ title: string; boxes: { src: string; alt: string; label: string }[] }> = ({ title, boxes }) => (
  <div className="absolute inset-0 flex flex-col p-[5cqw] gap-[3.5cqw]" style={{ background: PAPER, color: INK }}>
    <h3 className="font-extrabold uppercase text-[11cqw] leading-[0.9] tracking-[-0.03em] border-b-2 border-black pb-[2.5cqw]">{title}</h3>
    {boxes.map((box) => (
      <figure key={box.label} className="relative flex-1 min-h-0 border-2 border-black bg-white">
        <Tab className="absolute left-0 top-0 z-10 !text-[3.4cqw]">{box.label}</Tab>
        <img src={box.src} alt={box.alt} draggable={false} decoding="async" className="absolute inset-0 w-full h-full object-contain p-[1.5cqw]" />
      </figure>
    ))}
  </div>
);

/** A wide picture across the page, with room above it */
const Row: React.FC<{ src: string; alt: string; children?: React.ReactNode }> = ({ src, alt, children }) => (
  <div className="absolute inset-0 flex flex-col justify-end" style={{ background: '#F1F0EC', color: INK }}>
    <h3 className="flex-1 flex items-center px-[5cqw] font-extrabold uppercase text-[13cqw] leading-none tracking-[-0.04em]">{children}</h3>
    <img src={src} alt={alt} draggable={false} decoding="async" className="block w-full" />
  </div>
);

/** A picture that isn't the shape of the page, on black */
const Framed: React.FC<{ src: string; alt: string; label: string }> = ({ src, alt, label }) => (
  <div className="absolute inset-0 flex flex-col justify-center" style={{ background: INK }}>
    <img src={src} alt={alt} draggable={false} decoding="async" className="w-full" />
    <Tab className="absolute top-[4cqw] left-[4cqw] !bg-white !text-black">{label}</Tab>
  </div>
);

interface Section {
  title: string;
  /** Counted from 0 */
  page: number;
}

const Contents: React.FC<{ sections: Section[]; onPick: (page: number) => void }> = ({ sections, onPick }) => (
  <div className="absolute inset-0 flex flex-col p-[6cqw]" style={{ background: PAPER, color: INK }}>
    <h3 className="font-extrabold uppercase text-[14.4cqw] leading-[0.84] tracking-[-0.045em] whitespace-nowrap">The W Club</h3>
    <p className="mt-[3cqw] border-y-2 border-black py-[1.8cqw] text-[3.8cqw] font-bold flex justify-between">
      <span>Biggs lookbook</span>
      <span>Issue No. 01</span>
    </p>
    <ol className="mt-[2cqw] flex-1 min-h-0 flex flex-col">
      {sections.map((section) => (
        <li key={section.title} className="flex-1 border-b border-black/25 last:border-b-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPick(section.page);
            }}
            className="w-full h-full flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-black px-[1cqw]"
          >
            <span className="text-[5.2cqw] font-extrabold tracking-tight leading-none">{section.title}</span>
            <span className="text-[4.4cqw] font-bold tabular-nums">{section.page + 1}</span>
          </button>
        </li>
      ))}
    </ol>
  </div>
);

/** The lookbook in the villa: pictures of Biggs in a magazine you turn by hand. */
export function LookbookMagazine({ onClose, onOpenFanFits, onDressUp, onTurn }: LookbookMagazineProps) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const roomRef = useRef<HTMLDivElement | null>(null);
  const spread = box.w >= SPREAD_FROM;
  /** The page being read, counted from 0. In a spread it's the left one, except on the cover. */
  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState<{ to: number; dir: 1 | -1 } | null>(null);
  const leafRef = useRef<HTMLDivElement | null>(null);
  const shadeRef = useRef<HTMLDivElement | null>(null);
  const amountRef = useRef(0);
  const frameRef = useRef(0);
  const dragRef = useRef<{ id: number; x: number; y: number; t: number; moved: boolean; dir: 0 | 1 | -1 } | null>(null);
  const reduced = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, []);
  const jumpRef = useRef<(to: number) => void>(() => undefined);

  // Filled in below, once the pages can be counted
  const sections: Section[] = [];
  /** `starts` puts the page in the contents */
  const leaves: { page: React.ReactNode; starts?: string }[] = [
    { page: <Photo src={cover} alt="The W Club magazine, issue 01: Biggs in the navy 717 flame set, with his chain, watch, car and sneakers" /> },
    { page: <Contents sections={sections} onPick={(page) => jumpRef.current(page)} /> },
    { page: <Photo src={crew} alt="Seven looks on seven Biggs, crossing the road under a diamond W Club Biggs sign" /> },
    { page: <Photo src={flamePortrait} alt="Close-up of Biggs smiling in the navy flame pullover" label="717 Flame Set" />, starts: '717 Flame Set' },
    { page: <Photo src={flameAirport} alt="Biggs walking through an airport car park in the flame set, pulling a suitcase" /> },
    {
      page: (
        <Boxed
          title="Flames, all the way round"
          boxes={[
            { src: flamePieces, alt: 'The flame pullover and pants laid flat from the front, side and back', label: 'The set' },
            { src: flameTurn, alt: 'Biggs in the flame set from the front, side and back', label: 'On Biggs' },
          ]}
        />
      ),
    },
    { page: <Photo src={flameBlue} alt="Biggs in the royal blue 717 flame set, from the front, side and back" label="In blue" /> },
    { page: <Photo src={tsu} alt="Biggs in a white and blue tiger-striped Tennessee State 615 set, from the front, side and back" label="Tennessee 615" />, starts: 'Tennessee 615' },
    { page: <Photo src={tsuCap} alt="Biggs in the Tennessee State 615 set with a matching cap and an oversized pendant" label="With the cap" /> },
    { page: <Photo src={titansShorts} alt="Biggs in a navy 615 Titans jersey and white Biggs denim shorts, from the front, side and back" /> },
    { page: <Photo src={titansPants} alt="Biggs in the navy 615 Titans jersey and navy 717 sweatpants, from the front, side and back" /> },
    { page: <Photo src={tigerHoodie} alt="Biggs in the teal tiger zip hoodie and matching shorts" label="Teal Tiger" />, starts: 'Teal Tiger' },
    {
      page: (
        <Boxed
          title="Teal, up close"
          boxes={[
            {
              src: tigerDetails,
              alt: 'Biggs in the teal tiger set, with close-ups of his smile and grill and views from each side',
              label: 'Every angle',
            },
          ]}
        />
      ),
    },
    { page: <Photo src={tigerCar} alt="Biggs holding stacks of cash in front of a teal tiger-striped supercar" /> },
    { page: <Photo src={tigerAirport} alt="Biggs at the airport in a teal tiger pullover and lettered denim" label="Travel fit" at="right" /> },
    { page: <Photo src={snakeCrop} alt="Biggs in a cropped white tee, snakeskin sleeves and snakeskin dice jeans" label="Snakeskin & Dice" />, starts: 'Snakeskin & Dice' },
    { page: <Photo src={snakeTee} alt="Biggs in a full-length white tee, snakeskin sleeves and snakeskin dice jeans" /> },
    { page: <Photo src={snakeFur} alt="Biggs with his arms out in a snakeskin fur coat and fur hat over a white jacket" /> },
    { page: <Photo src={raceCrosswalk} alt="Biggs in a racing jacket walking over a black and white crosswalk" label="Race Jacket" />, starts: 'Race Jacket' },
    { page: <Photo src={raceStand} alt="Biggs standing in the racing jacket, black denim and a trucker cap" /> },
    { page: <Photo src={raceWalk} alt="Biggs mid-step in the racing jacket, black denim and boots" /> },
    { page: <Photo src={blackWhite} alt="Biggs in a black long sleeve and white wide-leg jeans" label="Long sleeves" />, starts: 'Long Sleeves & Denim' },
    { page: <Photo src={creamWhite} alt="Biggs in a cream long sleeve and white wide-leg jeans" /> },
    { page: <Photo src={creamBlue} alt="Biggs in a cream long sleeve and blue baggy jeans" /> },
    { page: <Photo src={creamWashed} alt="Biggs in a cream long sleeve and washed paneled jeans with a wallet chain" /> },
    { page: <Row src={sixLeft} alt="Three Biggs side by side: two in red plaid shirts, one in a black vest">Six fits</Row>, starts: 'Six Fits' },
    { page: <Row src={sixRight} alt="Three more Biggs side by side: one shirtless in navy denim, two in shaggy fur shirts">One pendant</Row> },
    { page: <Photo src={shortsTeal} alt="Biggs in a white tank and teal tiger shorts with a W Club Biggs belt buckle" label="Shorts" />, starts: 'Short Shorts' },
    { page: <Photo src={shortsTan} alt="Biggs in a white tank and tan shorts with a utility belt" /> },
    { page: <Photo src={shortsGym} alt="Biggs shirtless in tan shorts with a utility belt" /> },
    { page: <Photo src={tanShirt} alt="Biggs striding in a fedora, tan shirt, navy shorts and running shoes" /> },
    { page: <Photo src={figure} alt="Biggs as a jointed collectible figure in a white tank and teal tiger shorts" label="The figure" />, starts: 'Figures & Art' },
    { page: <Photo src={figureHat} alt="Biggs as a jointed figure in a brown hat and tan slacks with a diamond pendant" /> },
    { page: <Photo src={suitNecklace} alt="Biggs as a jointed figure in a brown suit, beside the gold and diamond pendant he wears" /> },
    { page: <Framed src={suv} alt="Biggs in a brown suit leaning out of the window of a black and gold SUV" label="Suit up" /> },
    { page: <Framed src={painting} alt="Painting of Biggs in a red robe and jeans, dribbling a basketball past a demon" label="Biggs Art" /> },
    { page: <div className="absolute inset-0 flex flex-col p-[6cqw]" style={{ background: PAPER, color: INK }}>
      <h3 className="font-extrabold uppercase text-[15cqw] leading-[0.86] tracking-[-0.04em]">Your turn</h3>
      <img
        src={fallWinter}
        alt="The Fall/Winter lookbook cover: three looks side by side"
        draggable={false}
        decoding="async"
        className="mt-[4cqw] flex-1 min-h-0 w-full object-cover object-top border-2 border-black"
      />
      <p className="my-[3.5cqw] text-[4.6cqw] font-semibold leading-snug">Put a fit together, save it, and let the club vote on it.</p>
      <div className="flex flex-col gap-2">
        {onDressUp && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDressUp();
            }}
            className="min-h-12 bg-black text-white text-[15px] font-extrabold cursor-pointer active:scale-[0.99] transition-transform"
          >
            Dress Biggs up
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenFanFits();
          }}
          className="min-h-12 border-2 border-black text-[15px] font-extrabold cursor-pointer active:scale-[0.99] transition-transform"
        >
          See fits and vote
        </button>
      </div>
    </div> },
    { page: <div className="absolute inset-0 flex items-center justify-center" style={{ background: '#0C3A3D' }}>
      <img src={logo} alt="The W Club Biggs" draggable={false} className="w-[62%]" />
    </div> },
  ];
  leaves.forEach(({ starts }, page) => starts && sections.push({ title: starts, page }));
  const pages = leaves.map((leaf) => leaf.page);
  const last = pages.length - 1;

  /** What's on the left and the right when the magazine is open at `at` */
  const sides = useCallback(
    (at: number): { left: number | null; right: number | null } => {
      if (!spread) return { left: null, right: at };
      if (at <= 0) return { left: null, right: 0 };
      const left = at % 2 === 1 ? at : at - 1;
      return { left, right: left + 1 <= last ? left + 1 : null };
    },
    [spread, last]
  );
  const next = (at: number): number | null => {
    const { left, right } = sides(at);
    const to = (spread ? right ?? left ?? 0 : at) + 1;
    return to > last ? null : to;
  };
  const before = (at: number): number | null => {
    const { left, right } = sides(at);
    const to = (spread ? left ?? right ?? 0 : at) - 1;
    return to < 0 ? null : sides(to).left ?? to;
  };

  useLayoutEffect(() => {
    const room = roomRef.current;
    if (!room) return;
    const measure = () => setBox({ w: room.clientWidth, h: room.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(room);
    return () => watch.disconnect();
  }, []);

  const pageW = Math.floor(Math.min(box.h * 0.75, spread ? box.w / 2 : box.w));
  const pageH = Math.floor((pageW * 4) / 3);

  /** 0 is where the page starts, 1 is turned all the way */
  const pose = useCallback((amount: number, dir: 1 | -1) => {
    amountRef.current = amount;
    const angle = dir === 1 ? -180 * amount : -180 * (1 - amount);
    if (leafRef.current) leafRef.current.style.transform = `rotateY(${angle}deg)`;
    if (shadeRef.current) shadeRef.current.style.opacity = String(Math.sin((Math.abs(angle) * Math.PI) / 180) * 0.45);
  }, []);

  const finish = useCallback(
    (to: number, dir: 1 | -1, commit: boolean) => {
      cancelAnimationFrame(frameRef.current);
      const from = amountRef.current;
      const goal = commit ? 1 : 0;
      const length = reduced ? 0 : TURN_MS * Math.max(0.25, Math.abs(goal - from));
      const start = performance.now();
      const step = (now: number) => {
        const t = length ? Math.min(1, (now - start) / length) : 1;
        const eased = from === 0 ? (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2) : 1 - (1 - t) ** 2;
        pose(from + (goal - from) * eased, dir);
        if (t < 1) {
          frameRef.current = requestAnimationFrame(step);
          return;
        }
        amountRef.current = 0;
        if (commit) setPage(to);
        setTurn(null);
      };
      frameRef.current = requestAnimationFrame(step);
    },
    [pose, reduced]
  );
  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const go = (to: number | null) => {
    if (to === null || turn || to === page) return;
    if (spread && sides(to).right === sides(page).right && sides(to).left === sides(page).left) return;
    const dir = to > page ? 1 : -1;
    onTurn?.();
    amountRef.current = 0;
    setTurn({ to, dir });
    finish(to, dir, true);
  };
  jumpRef.current = go;

  // The leaf is drawn a moment after a turn begins: put it where the finger already is
  useLayoutEffect(() => {
    if (turn) pose(amountRef.current, turn.dir);
  }, [turn, pose]);

  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => {
    if (e.key === 'ArrowRight') go(next(page));
    else if (e.key === 'ArrowLeft') go(before(page));
    else if (e.key === 'Escape') onClose();
    else return;
    e.stopPropagation();
    e.preventDefault();
  };
  useEffect(() => {
    // Before the villa's own keys
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (turn || dragRef.current || e.button > 0) return;
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, dir: 0 };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.moved = true;
      drag.dir = dx < 0 ? 1 : -1;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const to = drag.dir === 1 ? next(page) : before(page);
      if (to === null) {
        drag.dir = 0;
        return;
      }
      onTurn?.();
      amountRef.current = 0;
      setTurn({ to, dir: drag.dir });
    }
    if (drag.dir) pose(Math.min(1, Math.max(0, (-dx * drag.dir) / (pageW * (spread ? 1.7 : 1)))), drag.dir);
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    dragRef.current = null;
    if (!drag.moved || !drag.dir || !turn) return;
    const speed = ((e.clientX - drag.x) * -drag.dir) / Math.max(1, performance.now() - drag.t);
    finish(turn.to, turn.dir, e.type !== 'pointercancel' && (amountRef.current > 0.3 || speed > 0.35));
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 60);
  };
  const suppressClick = useRef(false);
  const onPageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current || turn) return;
    const area = e.currentTarget.getBoundingClientRect();
    const across = (e.clientX - area.left) / area.width;
    go(across < (spread ? 0.5 : 0.3) ? before(page) : next(page));
  };

  const here = sides(page);
  const there = turn ? sides(turn.to) : here;
  const flat = !turn ? here : turn.dir === 1 ? { left: here.left, right: there.right } : { left: there.left, right: here.right };
  const leaf = !turn ? null : turn.dir === 1 ? { front: here.right, back: there.left } : { front: there.right, back: here.left };
  const sheet = (index: number, side: 'left' | 'right') => (
    <div className="absolute inset-0 overflow-hidden" style={{ containerType: 'inline-size', background: PAPER }}>
      {pages[index]}
      {/* The fold down the middle */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 w-[9%] pointer-events-none"
        style={{
          [side === 'right' ? 'left' : 'right']: 0,
          background: `linear-gradient(to ${side === 'right' ? 'right' : 'left'}, rgba(0,0,0,0.26), rgba(0,0,0,0.05) 45%, transparent)`,
        }}
      />
    </div>
  );
  // Closed, it sits in the middle. Open, the fold does.
  const at = turn ? there : here;
  const slide = !spread ? 0 : at.left === null ? -pageW / 2 : at.right === null ? pageW / 2 : 0;

  // Have the next pictures ready before they're turned to
  const nearby = [next(page), before(page)].filter((n): n is number => n !== null).flatMap((n) => {
    const s = sides(n);
    return [s.left, s.right].filter((i): i is number => i !== null);
  });

  const shown = [here.left, here.right].filter((i): i is number => i !== null).map((i) => i + 1);
  const forward = next(page);
  const backward = before(page);
  const arrow =
    'w-12 h-12 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-default active:scale-95 transition-transform';

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Biggs lookbook magazine"
      className="absolute inset-0 z-10 flex flex-col text-white select-none"
      style={{ fontFamily: 'var(--font-display, system-ui, sans-serif)' }}
    >
      <div className="shrink-0 flex justify-end px-3 pt-[max(0.6rem,env(safe-area-inset-top))]">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="min-h-11 pl-3.5 pr-4 rounded-full bg-white text-black text-sm font-extrabold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
        >
          <X className="w-4 h-4" strokeWidth={2.6} />
          Close
        </button>
      </div>

      <div ref={roomRef} className="flex-1 min-h-0 mx-3 my-2.5 flex items-center justify-center">
        {pageW > 0 && (
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onClick={onPageClick}
            className="relative cursor-pointer"
            style={{
              width: spread ? pageW * 2 : pageW,
              height: pageH,
              perspective: pageW * 5,
              touchAction: 'pan-y pinch-zoom',
              transform: `translateX(${slide}px)`,
              transition: reduced ? 'none' : `transform ${TURN_MS}ms ease-in-out`,
            }}
          >
            {flat.left !== null && (
              <div className="absolute left-0 top-0 h-full shadow-[0_18px_50px_rgba(0,0,0,0.55)]" style={{ width: pageW }}>
                {sheet(flat.left, 'left')}
              </div>
            )}
            {flat.right !== null && (
              <div className="absolute right-0 top-0 h-full shadow-[0_18px_50px_rgba(0,0,0,0.55)]" style={{ width: pageW }}>
                {sheet(flat.right, 'right')}
              </div>
            )}
            {leaf && (
              <div
                ref={leafRef}
                className="absolute right-0 top-0 h-full z-10"
                style={{ width: pageW, transformOrigin: 'left center', transformStyle: 'preserve-3d', willChange: 'transform' }}
              >
                <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
                  {leaf.front !== null && sheet(leaf.front, 'right')}
                  <div ref={shadeRef} aria-hidden="true" className="absolute inset-0 bg-black opacity-0 pointer-events-none" />
                </div>
                <div
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: PAPER }}
                >
                  {leaf.back !== null && sheet(leaf.back, 'left')}
                </div>
              </div>
            )}
            <div hidden aria-hidden="true">
              {nearby.map((i) => (
                <React.Fragment key={i}>{pages[i]}</React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 flex items-center justify-center gap-4 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => go(backward)} disabled={backward === null} aria-label="Previous page" className={arrow}>
          <ChevronLeft className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={page === 1}
          className="min-h-12 min-w-[132px] px-4 rounded-full text-sm font-bold tabular-nums hover:bg-white/12 cursor-pointer disabled:cursor-default"
          aria-label={`Page ${shown.join(' and ')} of ${pages.length}. Go to the contents.`}
        >
          <span aria-live="polite">{page === 0 ? 'Swipe to open' : `${shown.join('–')} of ${pages.length}`}</span>
        </button>
        <button type="button" onClick={() => go(forward)} disabled={forward === null} aria-label="Next page" className={arrow}>
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </section>
  );
}
