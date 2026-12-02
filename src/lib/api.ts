import { NextRequest } from 'next/server';

/**
 * Reads a JSON request body and guarantees it is a plain object.
 * Returns null for malformed JSON, arrays, or primitive values so route
 * handlers can answer with a 400 instead of throwing a 500.
 */
export async function readJsonObject(
  req: NextRequest
): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return null;
    }
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}
