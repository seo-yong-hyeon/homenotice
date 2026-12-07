// 게시판 읽기 모듈(@homenotice/scraper)을 운영자 화면에서 쓰기 좋게 감싼 것.
// 학교 홈페이지에 접속하는 코드는 모두 서버에서만 돈다.
import { detect, boardFromUrl, fetchBoard, fetchPostDetail, PLATFORMS } from "@homenotice/scraper";

/** 게시판 설정 → 사람이 열어 볼 수 있는 게시판 목록 주소 (모르는 시스템이면 null) */
export function boardLink(platform, config) {
  if (!config) return null;
  // 게시판 읽기 모듈마다 boardUrl(config) 을 내보낸다(nuri·egov·seoul·usm·xboard)
  const make = PLATFORMS[platform]?.boardUrl;
  if (make) {
    try {
      return make(config);
    } catch {
      return null;
    }
  }
  return config.url || config.listUrl || null;
}

export function platformLabel(id) {
  return PLATFORMS[id]?.label || id || "알 수 없음";
}

/** 오류를 교사가 이해할 수 있는 말로 */
export function explainError(e) {
  const code = e?.code || e?.cause?.code || "";
  const msg = e?.message || String(e);
  const table = {
    ENOTFOUND: "홈페이지 주소를 찾을 수 없어요. 주소에 오타가 없는지 확인해 주세요.",
    EAI_AGAIN: "홈페이지 주소를 찾을 수 없어요(일시적 DNS 문제). 잠시 뒤 다시 해 보세요.",
    ECONNREFUSED: "학교 서버가 연결을 거부했어요. 홈페이지가 꺼져 있을 수 있어요.",
    ECONNRESET: "학교 서버가 연결을 끊었어요. 잠시 뒤 다시 해 보세요.",
    TIMEOUT: "학교 홈페이지가 15초 안에 응답하지 않았어요.",
    ETIMEDOUT: "학교 홈페이지가 응답하지 않았어요.",
    UNABLE_TO_VERIFY_LEAF_SIGNATURE:
      "학교 서버의 보안 인증서가 불완전해요(중간 인증서 누락). packages/scraper/certs/ 에 인증서를 추가해야 해요.",
    CERT_HAS_EXPIRED: "학교 서버의 보안 인증서가 만료됐어요.",
    DEPTH_ZERO_SELF_SIGNED_CERT: "학교 서버가 스스로 만든 인증서를 써서 안전하게 연결할 수 없어요.",
    ERR_TLS_CERT_ALTNAME_INVALID: "보안 인증서의 주소가 홈페이지 주소와 달라요. https 대신 http 로 해 보세요.",
  };
  return { message: table[code] || msg, code: code || null, detail: table[code] ? msg : null };
}

/** 운영자가 넣은 값이 게시판 주소인지 먼저 보고, 아니면 홈페이지로 보고 게시판을 찾는다 */
export async function findBoards(input) {
  const direct = boardFromUrl(input);
  if (direct) {
    return {
      direct: true,
      platform: direct.platform,
      platformLabel: platformLabel(direct.platform),
      finalUrl: input,
      candidates: [toChoice(direct.platform, { config: direct.config, label: "직접 입력한 게시판" })],
      boards: [],
    };
  }
  const d = await detect(input);
  return {
    direct: false,
    homepage: d.homepage,
    finalUrl: d.finalUrl,
    platform: d.platform,
    platformLabel: d.platform ? platformLabel(d.platform) : null,
    candidates: d.candidates.map((c) => toChoice(d.platform, c)),
    boards: d.boards.map((b) => toChoice(d.platform, b)),
  };
}

function toChoice(platform, b) {
  return { platform, config: b.config, label: b.label || "(이름 없음)", url: boardLink(platform, b.config), score: b.score ?? null };
}

/**
 * 게시판 미리보기: 최근 글 목록 + 맨 위 글 하나의 상세(작성일·첨부).
 * 상세는 한 번만 읽는다(학교 홈페이지에 부담을 주지 않도록).
 */
export async function previewBoard({ platform, config, excludeKeywords = [] }, { limit = 10, withDetail = true } = {}) {
  const board = { platform, config, excludeKeywords };
  const { method, posts } = await fetchBoard(board);
  let detail = null;
  let detailError = null;
  const first = posts.find((p) => !p.pinned) || posts[0];
  if (withDetail && first) {
    try {
      detail = { externalId: first.externalId, ...(await fetchPostDetail(board, first)) };
    } catch (e) {
      detailError = explainError(e).message;
    }
  }
  return { method, total: posts.length, posts: posts.slice(0, limit), detail, detailError };
}

/** 브라우저에서 넘어온 게시판 설정이 믿을 만한지 확인한다 */
export function validateBoardChoice(platform, config) {
  if (!PLATFORMS[platform]) throw new Error(`지원하지 않는 게시판 시스템이에요: ${platform}`);
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("게시판 설정이 비어 있어요");
  if (JSON.stringify(config).length > 2000) throw new Error("게시판 설정이 너무 길어요");
  for (const v of Object.values(config)) {
    if (v !== null && !["string", "number", "boolean"].includes(typeof v)) throw new Error("게시판 설정 형식이 이상해요");
  }
  // 주소로 다시 만들어 보고 같은 설정이 나오는지 확인(가능한 시스템만)
  // 주소에서 나오는 값(host·게시판 번호 등)은 주소로부터 다시 만든 값으로 바꾸고,
  // 그 밖의 표시(rss:false, loginRequired 등)는 그대로 둔다.
  const link = boardLink(platform, config);
  const again = link ? boardFromUrl(link) : null;
  if (link && PLATFORMS[platform].boardUrl) {
    const same =
      again &&
      again.platform === platform &&
      Object.entries(again.config).every(([k, v]) => String(config[k] ?? "") === String(v));
    if (!same) throw new Error("게시판 설정이 올바르지 않아요");
    return { platform, config: { ...config, ...again.config } };
  }
  return { platform, config };
}
