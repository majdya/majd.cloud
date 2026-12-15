// Dev-only API behind the /admin editor: GET and PUT /api/content read and write src/data/content.json.
// It exists only while `npm run dev` is running on your machine; the deployed site is static and has no write path.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const FILE = fileURLToPath(new URL("../src/data/content.json", import.meta.url));
const KEYS = ["seo", "profile", "expertise", "caseStudies", "experience", "earlier", "education", "workflow"];

function validate(data) {
  if (!data || typeof data !== "object") return "Content must be an object.";
  for (const k of KEYS) if (!(k in data)) return `Missing section "${k}".`;
  for (const c of data.caseStudies) if (!/^[a-z0-9-]+$/.test(c.slug || "")) return `Case study "${c.name || c.title}" needs a slug of lowercase letters, numbers and dashes.`;
  for (const j of data.experience) if (!/^\d{4}-\d{2}$/.test(j.start || "") || (j.end && !/^\d{4}-\d{2}$/.test(j.end))) return `Job "${j.title}" needs dates as YYYY-MM (leave end empty for a current role).`;
  const z = data.season;
  if (z?.enabled && (!/^\d{2}-\d{2}$/.test(z.from || "") || !/^\d{2}-\d{2}$/.test(z.to || ""))) return "Seasonal decorations need From and To as MM-DD.";
  if (z && z.lights && !["top", "headline"].includes(z.lights)) return 'String of lights must be "top", "headline" or empty.';
  return null;
}

export function contentApi() {
  return {
    name: "majd-content-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/content", async (req, res) => {
        res.setHeader("Content-Type", "application/json");
        // Only accept calls from this machine.
        const host = (req.headers.host || "").split(":")[0];
        if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) { res.statusCode = 403; return res.end('{"error":"Local only."}'); }
        if (req.method === "GET") return res.end(await readFile(FILE, "utf8"));
        if (req.method === "PUT") {
          let body = "";
          for await (const chunk of req) body += chunk;
          let data;
          try { data = JSON.parse(body); } catch { res.statusCode = 400; return res.end('{"error":"That is not valid JSON."}'); }
          const problem = validate(data);
          if (problem) { res.statusCode = 422; return res.end(JSON.stringify({ error: problem })); }
          await writeFile(FILE, JSON.stringify(data, null, 2) + "\n");
          return res.end('{"ok":true}');
        }
        res.statusCode = 405; res.end('{"error":"Use GET or PUT."}');
      });
    },
  };
}
