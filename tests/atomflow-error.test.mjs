import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null },
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
})
after(() => server.close())
const { generateCharacterImage } = await server.ssrLoadModule('/src/services/aiGenerator.ts')
const reference = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ioAAAAASUVORK5CYII='

const ATOMFLOW_CONFIG = {
  activeProvider: 'atomflow',
  providers: { atomflow: { model: 'gpt-image-2.6-sunburst', customModel: '', baseUrl: 'https://atomflow.vip', apiKey: 'test-key' } },
  imagePassMode: 'url',
  sendStitchedSheet: false,
  useProxy: false,
  gptParams: { endpointMode: 'images_edits_json', inputFidelity: 'high', size: '1024x1536', quality: 'high', background: 'auto', outputFormat: 'png', moderation: 'auto' },
}

/** 模拟一次 Atomflow 失败响应，返回 generateCharacterImage 抛出的 Error */
async function captureFailure(mockResponse) {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => mockResponse
  try {
    await generateCharacterImage({
      recipe: { extraImages: [{ url: reference, name: 'reference' }] },
      prompt: 'test prompt',
      config: ATOMFLOW_CONFIG,
    })
    assert.fail('expected generateCharacterImage to reject')
  } catch (error) {
    assert.ok(error instanceof Error, 'must reject with an Error')
    return error
  } finally {
    globalThis.fetch = originalFetch
  }
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

// 2026-11-25 实测：Atomflow 把改写后的英文提示词全文塞进 error.message 返回，
// 旧逻辑只透传 message，弹窗里只有提示词、看不到真正原因。
const LONG_REWRITTEN_PROMPT = `orealistic 3:4 vertical commercial studio portrait using the three uploaded reference images. ${'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(30)}TAIL_MARKER_SHOULD_BE_TRUNCATED`

test('Atomflow failure surfaces HTTP status and truncates a prompt-long error message', async () => {
  const error = await captureFailure(jsonResponse(400, { error: { message: LONG_REWRITTEN_PROMPT } }))
  assert.match(error.message, /\[Atomflow\]/)
  assert.match(error.message, /HTTP 400/)
  assert.match(error.message, /orealistic 3:4 vertical commercial studio portrait/)
  assert.match(error.message, /已截断/)
  assert.doesNotMatch(error.message, /TAIL_MARKER_SHOULD_BE_TRUNCATED/)
})

test('Atomflow failure includes the server error code and type when present', async () => {
  const error = await captureFailure(jsonResponse(400, {
    error: { message: 'Your request was rejected as a result of our safety system.', code: 'content_policy_violation', type: 'invalid_request_error' },
  }))
  assert.match(error.message, /HTTP 400/)
  assert.match(error.message, /content_policy_violation/)
  assert.match(error.message, /invalid_request_error/)
  assert.match(error.message, /rejected as a result of our safety system/)
})

test('Atomflow failure with a non-JSON error body still reports the HTTP status', async () => {
  const error = await captureFailure(
    new Response('<html><body>Bad Gateway</body></html>', { status: 502, headers: { 'Content-Type': 'text/html' } })
  )
  assert.match(error.message, /\[Atomflow\]/)
  assert.match(error.message, /HTTP 502/)
  assert.doesNotMatch(error.message, /Unexpected token|JSON/)
})

test('Atomflow failure with a short message keeps the message in full', async () => {
  const error = await captureFailure(jsonResponse(402, { error: { message: 'Insufficient balance' } }))
  assert.match(error.message, /HTTP 402/)
  assert.match(error.message, /Insufficient balance/)
  assert.doesNotMatch(error.message, /已截断/)
})
