export class ApiError extends Error {
  readonly status: number;
  readonly serverMessage: string | null;
  readonly code: string | null;

  constructor(
    message: string,
    status: number,
    serverMessage: string | null,
    code: string | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.serverMessage = serverMessage;
    this.code = code;
  }
}

export interface ApiErrorMessages {
  fallback: string;
  unauthorized?: string;
  notFound?: string;
}

export function jsonRequestInit(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

async function readServerError(
  response: Response,
): Promise<{ message: string | null; code: string | null }> {
  try {
    const payload = (await response.json()) as { error?: unknown; code?: unknown };
    return {
      message: typeof payload.error === "string" ? payload.error : null,
      code: typeof payload.code === "string" ? payload.code : null,
    };
  } catch {
    return { message: null, code: null };
  }
}

async function assertOk(
  input: string,
  init: RequestInit | undefined,
  messages: ApiErrorMessages,
): Promise<Response> {
  const response = await fetch(input, init);
  if (response.ok) return response;

  let message = messages.fallback;
  if (response.status === 401 && messages.unauthorized) {
    message = messages.unauthorized;
  } else if (response.status === 404 && messages.notFound) {
    message = messages.notFound;
  }

  const { message: serverMessage, code } = await readServerError(response);
  throw new ApiError(message, response.status, serverMessage, code);
}

export async function requestOk(
  input: string,
  init: RequestInit | undefined,
  messages: ApiErrorMessages,
): Promise<void> {
  await assertOk(input, init, messages);
}

export async function requestJson<T>(
  input: string,
  init: RequestInit | undefined,
  messages: ApiErrorMessages,
): Promise<T> {
  const response = await assertOk(input, init, messages);
  return (await response.json()) as T;
}
