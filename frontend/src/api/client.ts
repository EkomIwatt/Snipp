/**
 * API client layer (Instance 2 owns this).
 *
 * One thin surface over Contracts 1, 2, 3 (+ the Contract 5 error shape). It can
 * run in two modes, chosen by env so the frontend is independent of the backend:
 *
 *   VITE_USE_MOCKS=true  (default)  -> in-memory frozen-contract stubs (mocks.ts)
 *   VITE_USE_MOCKS=false            -> real HTTP to VITE_API_BASE_URL / dev proxy
 *
 * Either way callers get the same typed results and the same ApiError on failure,
 * so view code never knows or cares which mode is live.
 */

import { MockHttpError, mockApi } from "./mocks";
import type {
  CreatedLink,
  ApiErrorBody,
  LinkStats,
  ListLinksResponse,
} from "./types";

/** Empty base => relative `/api/*`, proxied by Vite to the backend in dev. */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

/** Default ON: the app runs standalone unless explicitly told to hit the API. */
const USE_MOCKS = (import.meta.env.VITE_USE_MOCKS ?? "true") !== "false";

/** Single error type all views handle (carries Contract 5's message + status). */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** true when the request never reached the server (offline, DNS, CORS). */
    public isNetwork = false,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const NETWORK_MESSAGE =
  "Can't reach the Snipp API. Check that the backend is running.";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      headers: { "Content-Type": "application/json", ...init?.headers },
      ...init,
    });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE, true);
  }

  // 204 / empty bodies aren't expected on our reads, but guard anyway.
  const text = await res.text();
  let body: unknown = undefined;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      if (!res.ok) {
        throw new ApiError(res.status, `Request failed (${res.status}).`);
      }
      throw new ApiError(res.status, "Received a malformed response.");
    }
  }

  if (!res.ok) {
    const msg =
      (body as ApiErrorBody | undefined)?.error ??
      `Request failed (${res.status}).`;
    throw new ApiError(res.status, msg);
  }

  return body as T;
}

/** Normalize the stub's MockHttpError into the same ApiError views expect. */
function fromMock(err: unknown): never {
  if (err instanceof MockHttpError) {
    throw new ApiError(err.status, err.body.error);
  }
  throw err;
}

export const api = {
  /** Contract 1 — POST /api/links */
  async createLink(long_url: string): Promise<CreatedLink> {
    if (USE_MOCKS) {
      return mockApi.createLink(long_url).catch(fromMock);
    }
    return request<CreatedLink>("/api/links", {
      method: "POST",
      body: JSON.stringify({ long_url }),
    });
  },

  /** Contract 2 — GET /api/links */
  async listLinks(): Promise<ListLinksResponse> {
    if (USE_MOCKS) {
      return mockApi.listLinks().catch(fromMock);
    }
    return request<ListLinksResponse>("/api/links");
  },

  /** Contract 3 — GET /api/links/{short_code}/stats */
  async getStats(shortCode: string): Promise<LinkStats> {
    if (USE_MOCKS) {
      return mockApi.getStats(shortCode).catch(fromMock);
    }
    return request<LinkStats>(
      `/api/links/${encodeURIComponent(shortCode)}/stats`,
    );
  },
};

export const clientMeta = { USE_MOCKS, API_BASE_URL };
