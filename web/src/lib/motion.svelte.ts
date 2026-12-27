// How the large envelope moves when nobody scrolls it: it closes and is sealed, or it breaks open and gives the letter.
import { SHUT, type Pose } from './cover.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const soft = (x: number) => x * x * (3 - 2 * x);

/** `drop` counts from 0 to 1 here: as a part of the room that the letter needs. */
export const OPEN: Pose = { ...SHUT, stamp: 0, turn: 1, out: 1, drop: 1 };

export class Motion {
  pose = $state.raw<Pose>(SHUT);
  #frames = new Set<number>();

  constructor(from: Pose) {
    this.pose = from;
  }

  /** Moves some of the numbers, each at its own time. In seconds: when it starts and when it is there. */
  play(steps: Partial<Record<keyof Pose, [to: number, start: number, end: number]>>): Promise<void> {
    const from = this.pose;
    const parts = Object.entries(steps) as [keyof Pose, [number, number, number]][];
    const whole = Math.max(...parts.map(([, [, , end]]) => end));
    const at = (seconds: number) => {
      const next = { ...this.pose };
      for (const [name, [to, start, end]] of parts) next[name] = from[name] + (to - from[name]) * soft(Math.min(1, Math.max(0, (seconds - start) / (end - start))));
      this.pose = next;
    };
    if (calm.matches) {
      at(whole);
      return Promise.resolve();
    }
    return new Promise((done) => {
      let last = performance.now();
      let passed = 0;
      let frame = 0;
      const step = (now: number) => {
        this.#frames.delete(frame);
        passed += Math.min(0.05, Math.max(0, now - last) / 1000);
        last = now;
        at(passed);
        if (passed >= whole) return done();
        this.#frames.add((frame = requestAnimationFrame(step)));
      };
      this.#frames.add((frame = requestAnimationFrame(step)));
    });
  }

  /** The sheet goes in and the flap comes down. The wax is a step of its own, for when the letter is really sealed. */
  close = (rest = 0) => this.play({ out: [0, 0, 0.9], drop: [rest, 0.1, 1.2], turn: [0, 0.65, 1.6] });
  seal = () => this.play({ stamp: [1, 0, 0.6] });
  open = () => this.play({ crack: [1, 0, 0.35], turn: [1, 0.35, 1.45], out: [1, 1.1, 2.3], drop: [1, 1.15, 2.4] });

  stop(): void {
    for (const frame of this.#frames) cancelAnimationFrame(frame);
  }
}
