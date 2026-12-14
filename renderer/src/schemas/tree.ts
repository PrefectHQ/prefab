import { z } from "zod";
import { componentBase } from "./base.ts";
import { actionOrList } from "./actions.ts";

export const treeNodeSchema = z.object({
  id: z.string().min(1),
  parentId: z.string().nullable().optional(),
  label: z.string().trim().min(1),
  selectable: z.boolean().optional(),
});

export const treeSchema = componentBase.extend({
  type: z.literal("Tree"),
  nodes: z.array(treeNodeSchema).or(z.string()),
  defaultExpanded: z.array(z.string()).optional(),
  name: z.string().optional(),
  value: z.string().optional(),
  onChange: actionOrList.optional(),
});

export type TreeNodeWire = z.infer<typeof treeNodeSchema>;
export type TreeWire = z.infer<typeof treeSchema>;
