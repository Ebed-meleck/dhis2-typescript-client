import type { HeaderMap, JsonValue } from "../src/index.js";

export interface MockFetchCall {
  readonly url: string;
  readonly init?: RequestInit | undefined;
  readonly headers: Headers;
  readonly body: string;
}

export interface MockFetch {
  readonly fetch: typeof fetch;
  readonly calls: readonly MockFetchCall[];
}

export type MockFetchHandler = (call: MockFetchCall, index: number) => Response | Promise<Response>;

export function createMockFetch(handler: MockFetchHandler): MockFetch {
  const calls: MockFetchCall[] = [];
  const fetchMock: typeof fetch = async (input, init) => {
    const call = await toCall(input, init);
    calls.push(call);
    return handler(call, calls.length - 1);
  };
  return { fetch: fetchMock, calls };
}

export function jsonResponse(payload: JsonValue, status = 200, headers: HeaderMap = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...headers
    }
  });
}

async function toCall(input: RequestInfo | URL, init: RequestInit | undefined): Promise<MockFetchCall> {
  if (input instanceof Request) {
    return {
      url: input.url,
      init,
      headers: new Headers(init?.headers ?? input.headers),
      body: init?.body ? await new Response(init.body).text() : ""
    };
  }
  return {
    url: String(input),
    init,
    headers: new Headers(init?.headers),
    body: init?.body ? await new Response(init.body).text() : ""
  };
}
