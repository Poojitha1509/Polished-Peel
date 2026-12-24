import { ITEMS, type Item, type Polisher, type Shoe } from "@/inngest/events";

export const W = 1280;
export const H = 710;
export const SHELF_MAX = 5;

export type Person = {
  jobId: string;
  name: string;
  shoe: Shoe;
  polisher: Polisher;
  vip: boolean;
  stage: string;
  shine: number;
  extra: boolean;
  look: number;
  task?: "scrub" | "buff" | "polish";
};
export type Shelf = Record<Item, number>;
export type Flight = { id: number; item: Item; polisher: Polisher };
export type Spot = { x: number; y: number };

export const AT_PICKUP = ["drying", "review", "lacing", "payment", "boxed", "laces"];
export const GONE = ["cancelled", "rejected", "unclaimed"];
export const BENCH: Record<Polisher, number> = { sipi: 490, missi: 795 };
/** Where each roped line starts. */
export const LANE: Record<Polisher, number> = { sipi: 372, missi: 692 };
export const columnX = (item: Item) => 191 + ITEMS.indexOf(item) * 63;

export const isInLine = (p: Person) => p.stage === "queued" || p.stage === "ready";

/** The line for one polisher: supplies ready first, then appointments, then arrival. */
export function lineFor<T extends Person>(people: T[], polisher: Polisher): T[] {
  const rank = (p: Person) => (p.stage === "ready" ? 0 : 2) + (p.vip ? 0 : 1);
  return people.filter((p) => p.polisher === polisher && isInLine(p)).sort((a, b) => rank(a) - rank(b));
}

// The pick-up spots follow the curve of the banana.
const PICKUP: Spot[] = [
  { x: 1012, y: 492 }, { x: 1084, y: 474 }, { x: 1154, y: 446 },
  { x: 962, y: 606 }, { x: 1028, y: 590 }, { x: 1090, y: 564 },
];

/** Where each customer's feet belong right now. */
export function placeEveryone(people: Person[]): Map<string, Spot> {
  const spots = new Map<string, Spot>();
  const pickup = people.filter((p) => AT_PICKUP.includes(p.stage));
  pickup.forEach((p, i) => spots.set(p.jobId, PICKUP[i % PICKUP.length]));
  for (const id of ["sipi", "missi"] as const) {
    lineFor(people, id).forEach((p, i) =>
      spots.set(p.jobId, { x: LANE[id] + 38 + Math.min(i, 2) * 72 + Math.max(0, i - 2) * 18, y: 614 }),
    );
  }
  for (const p of people) {
    // Leaving customers head for the tips of the banana, then fade out.
    if (p.stage === "working") spots.set(p.jobId, { x: BENCH[p.polisher] + 122, y: 506 });
    else if (p.stage === "done") spots.set(p.jobId, { x: W - 75, y: 420 });
    else if (GONE.includes(p.stage)) spots.set(p.jobId, { x: 80, y: 420 });
  }
  return spots;
}
