import { getClientSubscriptionToken } from "inngest/react";
import { z } from "zod";
import { shopChannel } from "@/inngest/channel";
import { inngest } from "@/inngest/client";

export async function POST(req: Request) {
  const body = z.object({ sid: z.uuid() }).safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Bad shop id" }, { status: 400 });
  const token = await getClientSubscriptionToken(inngest, {
    channel: shopChannel({ sid: body.data.sid }),
    topics: ["news"],
  });
  return Response.json(token);
}
