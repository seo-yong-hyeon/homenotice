// 학교 홈페이지 전용 HTTP 클라이언트
// - 인증서 검증은 항상 켠다. 대신 학교 서버가 빠뜨리고 보내는 "중간 인증서"를 certs/ 에 모아 두고 함께 신뢰한다.
// - 쿠키 유지, 리다이렉트(HTTP + 자바스크립트 location.href) 따라가기, 압축 해제, EUC-KR 등 문자셋 처리.
import https from "node:https";
import http from "node:http";
import tls from "node:tls";
import zlib from "node:zlib";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const CERT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "certs");
const extraCerts = readdirSync(CERT_DIR)
  .filter((f) => f.endsWith(".pem"))
  .map((f) => readFileSync(join(CERT_DIR, f), "utf8"));

const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 4, ca: [...tls.rootCertificates, ...extraCerts] });
const httpAgent = new http.Agent({ keepAlive: true, maxSockets: 4 });

export const USER_AGENT = "Mozilla/5.0 (compatible; HomeNoticeBot/0.1; +school notice alerts)";
const DEFAULT_TIMEOUT = 15000;
const MAX_REDIRECTS = 8;

export class FetchError extends Error {
  constructor(message, { code, status, url } = {}) {
    super(message);
    this.name = "FetchError";
    this.code = code;
    this.status = status;
    this.url = url;
  }
}

/** 요청 한 번(리다이렉트 따라가지 않음). body 가 있으면 POST */
function requestOnce(url, { headers, timeout, body }) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(
      u,
      { method: body ? "POST" : "GET", agent: u.protocol === "https:" ? httpsAgent : httpAgent, headers, timeout },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new FetchError("시간 초과", { code: "TIMEOUT", url })));
    req.on("error", (e) => reject(e instanceof FetchError ? e : new FetchError(e.message, { code: e.code, url })));
    req.end(body);
  });
}

/**
 * 학교 서버가 keep-alive 연결을 말없이 끊어 두는 경우(인천 누리집: RSS 404 직후 목록 요청)
 * "socket hang up"(ECONNRESET)이 난다. 이때만 잠깐 쉬고 한 번 더 요청한다.
 */
async function requestWithRetry(url, opts) {
  try {
    return await requestOnce(url, opts);
  } catch (e) {
    if (e.code !== "ECONNRESET" && !/socket hang up/i.test(e.message)) throw e;
    await new Promise((r) => setTimeout(r, 1000));
    return requestOnce(url, opts);
  }
}

function decompress(body, encoding) {
  try {
    if (encoding === "gzip") return zlib.gunzipSync(body);
    if (encoding === "deflate") return zlib.inflateSync(body);
    if (encoding === "br") return zlib.brotliDecompressSync(body);
  } catch {
    /* 압축 헤더가 틀린 서버가 있어 원본을 그대로 쓴다 */
  }
  return body;
}

function decodeText(body, contentType = "") {
  let charset = /charset=([\w-]+)/i.exec(contentType)?.[1];
  if (!charset) {
    const head = body.subarray(0, 2048).toString("latin1");
    charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] || /encoding=["']([\w-]+)/i.exec(head)?.[1];
  }
  charset = (charset || "utf-8").toLowerCase();
  if (charset === "ks_c_5601-1987" || charset === "ksc5601" || charset === "cp949") charset = "euc-kr";
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

/** 짧은 "접속중입니다" 페이지의 자바스크립트 이동 주소 */
export function findScriptRedirect(html) {
  if (html.length > 4000) return null;
  const m = /(?:document\.|window\.)?location(?:\.href)?\s*(?:=|\.replace\(|\.assign\()\s*["']([^"']+)["']/.exec(html)
    || /<meta[^>]+http-equiv=["']?refresh[^>]+url=([^"'>\s]+)/i.exec(html);
  return m ? m[1] : null;
}

/**
 * 쿠키를 유지하는 세션. 한 학교를 읽는 동안 하나만 쓴다.
 */
export function createSession({ timeout = DEFAULT_TIMEOUT } = {}) {
  const cookies = new Map(); // host -> Map(name -> value)

  function cookieHeader(u) {
    const jar = cookies.get(u.hostname);
    return jar && jar.size ? [...jar].map(([k, v]) => `${k}=${v}`).join("; ") : undefined;
  }
  function storeCookies(u, setCookie) {
    if (!setCookie) return;
    let jar = cookies.get(u.hostname);
    if (!jar) cookies.set(u.hostname, (jar = new Map()));
    for (const line of [].concat(setCookie)) {
      const [pair] = line.split(";");
      const i = pair.indexOf("=");
      if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }

  /**
   * GET 요청. HTTP 리다이렉트를 따라가고, followScript 가 켜져 있으면 자바스크립트 이동도 따라간다.
   * @returns {Promise<{status:number, url:string, text:string}>}
   */
  async function get(url, { followScript = false, form = null } = {}) {
    let current = new URL(url);
    // form 이 있으면 첫 요청만 POST(화면이 자바스크립트로 목록을 불러오는 학교용). 리다이렉트 뒤에는 GET.
    let body = form ? new URLSearchParams(form).toString() : undefined;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await requestWithRetry(current.href, {
        timeout,
        body,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "ko-KR,ko;q=0.9",
          "Accept-Encoding": "gzip, deflate, br",
          ...(cookieHeader(current) ? { Cookie: cookieHeader(current) } : {}),
          ...(body ? { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "Content-Length": Buffer.byteLength(body) } : {}),
        },
      });
      storeCookies(current, res.headers["set-cookie"]);
      if (res.status >= 300 && res.status < 400 && res.headers.location) {
        current = new URL(res.headers.location, current);
        body = undefined;
        continue;
      }
      const text = decodeText(decompress(res.body, res.headers["content-encoding"]), res.headers["content-type"]);
      if (followScript && res.status === 200) {
        const next = findScriptRedirect(text);
        if (next && !/sso\//i.test(next)) {
          current = new URL(next, current);
          continue;
        }
      }
      return { status: res.status, url: current.href, text };
    }
    throw new FetchError("리다이렉트가 너무 많아요", { code: "TOO_MANY_REDIRECTS", url });
  }

  /** 폼 POST (form: {이름: 값}). 응답 모양은 get 과 같다. */
  const post = (url, form) => get(url, { form });

  return { get, post };
}
