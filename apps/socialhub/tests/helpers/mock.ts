import {createServer, type IncomingMessage, type ServerResponse} from 'node:http';
import type {AddressInfo} from 'node:net';

export interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  json: any;
  contentType: string;
}

export type MockHandler = (req: RecordedRequest) => {status?: number; body?: unknown; headers?: Record<string, string>; raw?: string} | undefined;

export interface MockProvider {
  url: string;
  requests: RecordedRequest[];
  close: () => Promise<void>;
  find: (method: string, path: string) => RecordedRequest | undefined;
  calls: (method: string, pathPrefix: string) => RecordedRequest[];
}

/**
 * A real HTTP server standing in for a social platform.
 * Contract tests drive the actual adapter code against it, so request shape,
 * auth headers and error handling are all exercised — nothing is stubbed at the
 * adapter boundary.
 */
export async function mockProvider(routes: Record<string, MockHandler> = {}): Promise<MockProvider> {
  const requests: RecordedRequest[] = [];

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks).toString('utf8');
    const url = new URL(req.url ?? '/', 'http://localhost');
    let json: any = null;
    try {
      json = body ? JSON.parse(body) : null;
    } catch {
      json = null;
    }
    const recorded: RecordedRequest = {
      method: req.method ?? 'GET',
      path: url.pathname,
      query: url.search,
      headers: req.headers,
      body,
      json,
      contentType: String(req.headers['content-type'] ?? ''),
    };
    requests.push(recorded);

    const key = `${recorded.method} ${recorded.path}`;
    const handler = routes[key] ?? routes[`* ${recorded.path}`] ?? routes['*'];
    let result: ReturnType<MockHandler>;
    try {
      result = handler?.(recorded);
    } catch (error) {
      res.writeHead(500, {'content-type': 'application/json'});
      res.end(JSON.stringify({error: {message: String(error)}}));
      return;
    }
    if (!result) {
      res.writeHead(404, {'content-type': 'application/json'});
      res.end(JSON.stringify({error: {message: 'no mock route for ' + key}}));
      return;
    }
    const status = result.status ?? 200;
    const payload = result.raw ?? JSON.stringify(result.body ?? {});
    res.writeHead(status, {'content-type': 'application/json', ...(result.headers ?? {})});
    res.end(payload);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const {port} = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
    find: (method, path) => requests.find((r) => r.method === method && r.path === path),
    calls: (method, pathPrefix) => requests.filter((r) => r.method === method && r.path.startsWith(pathPrefix)),
  };
}

/** Minimal receiver used to assert webhook signatures and retry behaviour. */
export async function mockReceiver(handler?: (req: RecordedRequest) => {status?: number; headers?: Record<string, string>} | undefined) {
  const received: RecordedRequest[] = [];
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks).toString('utf8');
    const recorded: RecordedRequest = {
      method: req.method ?? 'POST',
      path: (req.url ?? '/').split('?')[0],
      query: '',
      headers: req.headers,
      body,
      json: (() => {
        try {
          return JSON.parse(body);
        } catch {
          return null;
        }
      })(),
      contentType: String(req.headers['content-type'] ?? ''),
    };
    received.push(recorded);
    const result = handler?.(recorded);
    res.writeHead(result?.status ?? 200, {'content-type': 'application/json', ...(result?.headers ?? {})});
    res.end('{"ok":true}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const {port} = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/hook`,
    received,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
