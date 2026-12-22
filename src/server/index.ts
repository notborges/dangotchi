import { parseHex } from "../color";
import { bodyNames, finishNames, png, type PngOptions } from "../png";

export interface HandlerOptions {
  /** The largest picture anyone may ask for. Bigger ones take much longer to draw. */
  maxSize?: number;
  defaults?: PngOptions;
}

const MIN_SIZE = 16;
const MAX_NAME_LENGTH = 200;
const PATH = /\/([^/]+)\.png$/;

/** Answers `GET /Pedro.png?size=256&finish=felt&body=cat&background` with a PNG. */
export function handler({ maxSize = 512, defaults = {} }: HandlerOptions = {}) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    }
    const { pathname, searchParams } = new URL(request.url);
    const name = nameFrom(pathname);
    if (name === null) return new Response("Not found", { status: 404 });

    const { finish, body, color, size, background } = Object.fromEntries(searchParams);
    if (name.length > MAX_NAME_LENGTH) return badRequest(`The name can have up to ${MAX_NAME_LENGTH} characters`);
    if (finish !== undefined && !isOneOf(finishNames, finish)) return badRequest(`finish must be one of: ${finishNames.join(", ")}`);
    if (body !== undefined && !isOneOf(bodyNames, body)) return badRequest(`body must be one of: ${bodyNames.join(", ")}`);
    const hex = color === undefined ? undefined : parseHex(`#${color.replace(/^#/, "")}`);
    if (hex === null) return badRequest("color must be a hex colour, like ff5500");
    const pixels = size === undefined ? undefined : Number(size);
    if (pixels !== undefined && !(Number.isInteger(pixels) && pixels >= MIN_SIZE && pixels <= maxSize)) {
      return badRequest(`size must be a whole number from ${MIN_SIZE} to ${maxSize}`);
    }

    const file = await png(name, {
      ...defaults,
      ...(finish && { finish }),
      ...(body && { body }),
      ...(hex && { color: hex }),
      ...(pixels && { size: pixels }),
      ...(background !== undefined && { background: background !== "false" }),
    });
    const headers = { "content-type": "image/png", "content-length": String(file.length), "cache-control": "public, max-age=86400" };
    return new Response(request.method === "HEAD" ? null : file, { headers });
  };
}

function nameFrom(pathname: string) {
  const encoded = PATH.exec(pathname)?.[1];
  if (!encoded) return null;
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

const isOneOf = <T extends string>(options: readonly T[], value: string): value is T => (options as readonly string[]).includes(value);
const badRequest = (message: string) => new Response(message, { status: 400 });
