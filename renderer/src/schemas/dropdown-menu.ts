import { z } from "zod";
import { componentBase, containerBase } from "./base.ts";
import { actionOrList } from "./actions.ts";

export const dropdownMenuSchema = containerBase.extend({
  type: z.literal("DropdownMenu"),
  side: z.enum(["top", "right", "bottom", "left"]).optional(),
});

export const dropdownMenuItemSchema = componentBase.extend({
  type: z.literal("DropdownMenuItem"),
  label: z.string(),
  icon: z.string().optional(),
  disabled: z.union([z.boolean(), z.string()]).optional(),
  onClick: actionOrList.optional(),
});
