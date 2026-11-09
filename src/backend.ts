import type { SpindleAPI } from "lumiverse-spindle-types";
import { renderMath } from "./math";

declare const spindle: SpindleAPI;

const MAY_CONTAIN_MATH = /\$|\\[[(]/;

spindle.registerMessageContentProcessor(async ctx => {
  // Other origins are written to the saved message and would put SVG in the prompt.
  if (ctx.origin !== "render" || !MAY_CONTAIN_MATH.test(ctx.content)) return;
  const content = renderMath(ctx.content);
  return content === ctx.content ? undefined : { content };
});
