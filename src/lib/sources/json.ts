// Default source: src/data/content.json, edited through /admin while `npm run dev` runs.
import data from "../../data/content.json";
import type { Content } from "../content-types";
import type { ContentSource } from "./types";

export const jsonSource: ContentSource = {
  name: "json",
  async load() {
    return structuredClone(data) as Content;
  },
};
