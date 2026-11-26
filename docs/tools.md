# Custom Python tools

Custom tools are Python scripts your agents can call at runtime — API
lookups, calculations, database queries, anything expressible in Python. They
run in Mind2Flow's sandboxed execution service.

## Create a tool

```ts
const tool = await m2f.tools.create({
  name: 'fx_rates',
  description: 'Fetches the current EUR/USD exchange rate',
  code: `
import json, urllib.request
data = json.load(urllib.request.urlopen('https://api.exchangerate.host/latest?base=EUR&symbols=USD'))
print(json.dumps({'eur_usd': data['rates']['USD']}))
`,
  examples: ['What is the euro worth right now?'],
  isPublic: false, // only platform administrators can publish a tool (403 otherwise)
});
```

CLI — push a local file:

```bash
m2f tools push ./fx_rates.py --description "Fetches EUR/USD rate"
# update later:
m2f tools push ./fx_rates.py --description "..." --tool-id <toolId>
```

### Tips for the sandbox

- Define helper functions **inside** a `main()` function and call `main()` at
  the end: the sandbox runs the code with separate globals and locals, so
  helpers defined at the top level cannot see each other.
- Whatever the tool prints goes back to the agent. Print one JSON line.

### Returning images

A tool can return images — a chart, a report card, a branded picture. Print
JSON with an `images` list:

```python
print(json.dumps({
    "ok": True,
    "images": [{"base64": "<PNG or JPEG as base64>", "mimetype": "image/png"}],
}))
```

The images are attached to the agent's reply on every channel (WhatsApp, the
CRM including WhatsApp groups, the shared link). The agent only sees a short
`image_ref`, never the image data. Up to 4 images per call, 8 MB each; no
storage or public URL is needed. If the tool was given an image made earlier
in the conversation (by its `image_ref`) and returns its own, only the new one
is sent.

A ready-made public example: **Genera Reporte en Imagen** (`m2f tools list --public`)
draws a branded report of figures from a "FICHA DE REPORTE" in the agent's prompt.

## Test code in the sandbox

Requires the `tools:execute` scope.

```ts
const run = await m2f.tools.executePython({ code: 'print(2 + 2)' });
console.log(run.stdout);   // "4"
```

CLI: `m2f tools exec ./script.py --timeout 30`

## Attach a tool to an agent

Set `customToolId` when creating/updating an agent:

```ts
await m2f.agents.update(agentId, { customToolId: tool.id });
```

## Discover public tools

```ts
const community = await m2f.tools.listPublic({ limit: 20 });
```

CLI: `m2f tools list --public`
