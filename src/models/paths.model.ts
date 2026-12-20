import { v4 as uuidv4 } from "uuid";
import { Condition } from "@models";
import { Edge } from "@xyflow/react";

export enum PATH_TYPE {
  TEXT = "TEXT",
  BUTTON = "BUTTON",
  CONDITION = "CONDITION",
  AUTO = "AUTO",
}

export type PathData = {
  conditions: Condition[];
  /** Random forks only: a whole number ≥ 1, the path's share of the matching paths' total; absent means 1. */
  weight?: number;
};

export type Path = Edge<PathData, "GraphPath">;

export const newPath = (): Path => ({
  id: uuidv4(),
  source: "",
  target: "",
  data: {
    conditions: [],
  },
});
