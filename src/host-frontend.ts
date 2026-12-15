import type { SpindleFrontendContext } from "lumiverse-spindle-types";
import { checkHost } from "./host-update";

export function setup(ctx: SpindleFrontendContext) {
  return checkHost(ctx, () => {});
}
