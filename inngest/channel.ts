import { realtime, staticSchema } from "inngest";
import type { Item } from "./events";

export type Stage =
  | "queued"
  | "ready"
  | "working"
  | "drying"
  | "review"
  | "lacing"
  | "payment"
  | "boxed"
  | "laces"
  | "done"
  | "rejected"
  | "cancelled"
  | "unclaimed";

/** One announcement from a run. "{name}" is filled in with the customer's name. */
export type ShopNews = {
  at: number;
  jobId: string;
  stage?: Stage;
  /** Which of the 12 primitives just fired (1-12). */
  lamp?: number;
  /** A line of dialogue and who says it. */
  who?: "polisher" | "customer" | "stock";
  say?: string;
  /** Shop log entry: what happened, then why Inngest made it so. */
  log?: string;
  why?: string;
  /** The bench step running right now, so the animation matches the workflow. */
  task?: "scrub" | "buff" | "polish";
  /** 0 muddy, 1 scrubbed, 2 buffed, 3 gleaming */
  shine?: number;
  took?: Item;
  delivered?: Item[];
  door?: "open" | "stuck" | "closed";
  extraShine?: number;
};

// Every visitor gets a private shop, so judges never see each other's customers.
export const shopChannel = realtime.channel({
  name: ({ sid }: { sid: string }) => `shop:${sid}`,
  topics: { news: { schema: staticSchema<ShopNews>() } },
});
