import { test } from "node:test"
import assert from "node:assert/strict"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

// A private HOME holding an inventory cache written by an older plugin: the raw entries
// carry names, the enriched models it saved do not. No models.dev cache, no network.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "opm-inv-"))
process.env.HOME = home
process.env.XDG_CONFIG_HOME = path.join(home, ".config")
const cacheDir = path.join(home, ".cache", "opencode-provider-manager")
fs.mkdirSync(cacheDir, { recursive: true })
const raw = [
  { id: "m-x", name: "Model X", context_length: 65536, capabilities: { function_calling: true },
    meta: { llamaswap: { type: "model", pipeline_tag: "text-generation", aliases: ["m-x:alt"] } } },
  { id: "sel-x", name: "Model X · No thinking",
    meta: { llamaswap: { type: "selector", pipeline_tag: "text-generation", targets: ["m-x:alt"] } } },
]
const stale = raw.map((r) => ({ id: r.id, name: r.id, tools: false, vision: false, context: 128000, output: 32000 }))
fs.writeFileSync(path.join(cacheDir, "inventory.json"),
  JSON.stringify({ p: { baseURL: "http://127.0.0.1:1/v1", raw, models: stale } }))

const { loadInventories } = await import("../dist/server.js")

test("loadInventories rebuilds cached models from the cached raw entries", () => {
  const [[id, inv]] = loadInventories()
  assert.equal(id, "p")
  const byId = Object.fromEntries(inv.models.map((m) => [m.id, m]))
  assert.equal(byId["m-x"].name, "Model X")
  assert.equal(byId["sel-x"].name, "Model X · No thinking")
  assert.equal(byId["sel-x"].tools, true)
  assert.equal(byId["sel-x"].context, 65536)
  assert.equal(inv.checked, 0)
})
