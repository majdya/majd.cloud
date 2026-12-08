// MongoDB source. Stores the whole Content document in one collection document, so the schema
// stays the same as content.json. Needs the driver only when selected: `npm install mongodb`.
//
// Document shape: { _id: "main", data: <content.json> } in the collection named by MONGODB_COLLECTION.
// Environment: CONTENT_SOURCE=mongo, MONGODB_URI, optional MONGODB_DB (default "majd_cloud"),
// MONGODB_COLLECTION (default "site_content"), CONTENT_ID (default "main").
import type { Content } from "../content-types";
import { env, required, type ContentSource } from "./types";

export const mongoSource: ContentSource = {
  name: "mongo",
  async load() {
    const driver = "mongodb"; // kept out of the bundle until this source is chosen
    const { MongoClient } = await import(/* @vite-ignore */ driver).catch(() => {
      throw new Error("CONTENT_SOURCE=mongo needs the driver: run `npm install mongodb`.");
    });
    const client = new MongoClient(required("MONGODB_URI"));
    try {
      await client.connect();
      const col = client.db(env("MONGODB_DB") ?? "majd_cloud").collection(env("MONGODB_COLLECTION") ?? "site_content");
      const doc = await col.findOne({ _id: env("CONTENT_ID") ?? "main" });
      if (!doc?.data) throw new Error("No site_content document found in MongoDB.");
      return doc.data as Content;
    } finally {
      await client.close();
    }
  },
};
