import type { TreeNode } from "../types";
import { COMMON_NODES } from "./common";
import { ECOMMERCE_NODES } from "./ecommerce";
import { INFORMATIONAL_NODES } from "./informational";

export type ProjectType = "informational" | "ecommerce";

export function nodesFor(type: ProjectType): TreeNode[] {
  return [...COMMON_NODES, ...(type === "ecommerce" ? ECOMMERCE_NODES : INFORMATIONAL_NODES)];
}

export { COMMON_NODES, ECOMMERCE_NODES, INFORMATIONAL_NODES };
