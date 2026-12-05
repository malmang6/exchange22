import "server-only";

import { env } from "./env";

// Airtable REST 호출. 서버에서만 쓴다. 실패해도 자동으로 다시 시도하지 않는다.

export type AirtableRecord<F = Record<string, unknown>> = { id: string; createdTime?: string; fields: F };

export class AirtableError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${env.airtableApiUrl()}/v0/${env.airtableBaseId()}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.airtableToken()}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || data?.error?.type || `HTTP ${res.status}`;
    throw new AirtableError(`Airtable ${method} ${path.split("?")[0]} 실패: ${msg}`, res.status);
  }
  return data as T;
}

/** 표 전체(또는 조건에 맞는 행)를 읽는다. 100행씩 페이지를 넘긴다. */
export async function listRecords<F>(
  table: string,
  opts: { filterByFormula?: string; fields?: string[]; maxRecords?: number } = {},
): Promise<AirtableRecord<F>[]> {
  const out: AirtableRecord<F>[] = [];
  let offset: string | undefined;
  do {
    const q = new URLSearchParams();
    if (opts.filterByFormula) q.set("filterByFormula", opts.filterByFormula);
    if (opts.maxRecords) q.set("maxRecords", String(opts.maxRecords));
    opts.fields?.forEach((f) => q.append("fields[]", f));
    if (offset) q.set("offset", offset);
    const page = await call<{ records: AirtableRecord<F>[]; offset?: string }>("GET", `${encodeURIComponent(table)}?${q}`);
    out.push(...page.records);
    offset = page.offset;
  } while (offset && (!opts.maxRecords || out.length < opts.maxRecords));
  return out;
}

export async function getRecord<F>(table: string, id: string): Promise<AirtableRecord<F>> {
  return call("GET", `${encodeURIComponent(table)}/${encodeURIComponent(id)}`);
}

/** 10행씩 나눠 만든다(Airtable 한 번 요청 한도). typecast로 선택지 문자열을 그대로 받게 한다. */
export async function createRecords<F>(table: string, rows: F[]): Promise<AirtableRecord<F>[]> {
  const out: AirtableRecord<F>[] = [];
  for (let i = 0; i < rows.length; i += 10) {
    const chunk = rows.slice(i, i + 10).map((fields) => ({ fields }));
    const res = await call<{ records: AirtableRecord<F>[] }>("POST", encodeURIComponent(table), { records: chunk, typecast: false });
    out.push(...res.records);
  }
  return out;
}

export async function updateRecords<F>(table: string, rows: { id: string; fields: Partial<F> }[]): Promise<AirtableRecord<F>[]> {
  const out: AirtableRecord<F>[] = [];
  for (let i = 0; i < rows.length; i += 10) {
    const res = await call<{ records: AirtableRecord<F>[] }>("PATCH", encodeURIComponent(table), { records: rows.slice(i, i + 10) });
    out.push(...res.records);
  }
  return out;
}

/** filterByFormula 안에 넣을 문자열을 안전하게 감싼다 */
export const formulaString = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
