import { createServer } from "node:http"
import app from "./index.js"

const port = Number(process.env.PORT) || 8000

// 把 Node 的 IncomingMessage 适配成 Web 标准 Request，交给 fetch 处理器
function toRequest(req) {
  const url = `http://${req.headers.host}${req.url}`
  const hasBody = req.method !== "GET" && req.method !== "HEAD"
  return new Request(url, {
    method: req.method,
    headers: req.headers,
    body: hasBody ? req : undefined,
    duplex: hasBody ? "half" : undefined,
  })
}

createServer(async (req, res) => {
  try {
    const response = await app.fetch(toRequest(req))
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (err) {
    res.writeHead(500, { "content-type": "application/json" })
    res.end(JSON.stringify({ error: String(err?.message ?? err) }))
  }
}).listen(port, () => {
  console.log(`Server running at http://localhost:${port}`)
})
