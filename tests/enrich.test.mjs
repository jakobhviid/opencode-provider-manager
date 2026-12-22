import { test } from "node:test"
import assert from "node:assert"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

// A private HOME with a fresh, empty models.dev cache: enrichment never reaches the
// network, and no models.dev name or limit can stand in for what the endpoint says.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "opm-enrich-"))
process.env.HOME = home
fs.mkdirSync(path.join(home, ".cache", "opencode-provider-manager"), { recursive: true })
fs.writeFileSync(
  path.join(home, ".cache", "opencode-provider-manager", "models-dev.json"),
  JSON.stringify({ timestamp: Date.now(), data: {} }),
)
const { enrichModels } = await import("../dist/discovery.js")

// Shapes as llama-swap publishes them: a stanza with capabilities and an alias, and a
// selector routed to that alias, carrying a name and metadata but no capabilities.
const stanza = {
  id: "qwen3.8-27b-q4kxl",
  name: "Qwen3.8",
  architecture: { input_modalities: ["text", "image"], output_modalities: ["text"] },
  capabilities: { function_calling: true, vision: true },
  supported_parameters: ["tools", "tool_choice"],
  context_length: 262144,
  meta: { llamaswap: { type: "model", pipeline_tag: "image-text-to-text", aliases: ["qwen3.8-27b-q4kxl:nothink"] } },
}
const selector = {
  id: "qwen3.8-27b-q4kxl-nothink",
  name: "Qwen3.8 · No thinking",
  meta: { llamaswap: { type: "selector", pipeline_tag: "image-text-to-text", targets: ["qwen3.8-27b-q4kxl:nothink"] } },
}
const bare = { id: "plain-model" }

test("enrichModels: the default shows the endpoint's names, else the id", async () => {
  const models = await enrichModels([stanza, selector, bare])
  const names = Object.fromEntries(models.map((m) => [m.id, m.name]))
  assert.deepStrictEqual(names, {
    "plain-model": "plain-model",
    "qwen3.8-27b-q4kxl": "Qwen3.8",
    "qwen3.8-27b-q4kxl-nothink": "Qwen3.8 · No thinking",
  })
})

test("enrichModels: slug shows ids even when the endpoint names its models", async () => {
  const models = await enrichModels([stanza], { displayStyle: "slug" })
  assert.strictEqual(models[0].name, "qwen3.8-27b-q4kxl")
})

test("enrichModels: a selector takes tools, vision and context from its target", async () => {
  const sel = (await enrichModels([stanza, selector])).find((m) => m.id === selector.id)
  assert.strictEqual(sel.tools, true)
  assert.strictEqual(sel.vision, true)
  assert.strictEqual(sel.context, 262144)
})

test("enrichModels: a selector whose target is missing describes only itself", async () => {
  const [sel] = await enrichModels([selector])
  assert.strictEqual(sel.tools, false)
  assert.strictEqual(sel.vision, false)
  assert.strictEqual(sel.context, 128000)
})
