import { eventType, staticSchema } from "inngest";

export type Shoe = "oxford" | "boot" | "sneaker" | "croc";
export type Polisher = "sipi" | "missi";
export const ITEMS = ["polish", "cloth", "brush", "laces"] as const;
export type Item = (typeof ITEMS)[number];

type Job = { sid: string; jobId: string };
export type Customer = Job & {
  name: string;
  shoe: Shoe;
  polisher: Polisher;
  vip: boolean;
  /** Rush-hour walk-ins approve and pay by themselves. */
  walkIn: boolean;
  /** The polish column is spoken for, so this order needs the stock room. */
  refill: boolean;
};

export const customerArrived = eventType("customer/arrived", {
  schema: staticSchema<Customer>(),
});
export const supplyNeeded = eventType("supplies/needed", {
  schema: staticSchema<Job & { item: Item; walkIn: boolean }>(),
});
export const supplyFetched = eventType("supplies/fetched", {
  schema: staticSchema<Job & { item: Item }>(),
});
export const moreShine = eventType("customer/more-shine", {
  schema: staticSchema<Job & { clicks: number }>(),
});
export const reviewed = eventType("customer/reviewed", {
  schema: staticSchema<Job & { verdict: "approve" | "redo" }>(),
});
export const paid = eventType("customer/paid", { schema: staticSchema<Job>() });
export const leftBarefoot = eventType("customer/left-barefoot", {
  schema: staticSchema<Job>(),
});
export const lacesReported = eventType("customer/laces-reported", {
  schema: staticSchema<Job & { held: boolean }>(),
});
