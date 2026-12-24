import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";

export const inngest = new Inngest({
  id: "the-shoe-must-go-on",
  middleware: [scoreMiddleware()],
});
