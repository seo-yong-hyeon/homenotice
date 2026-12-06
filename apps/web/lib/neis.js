// 나이스 교육정보 개방포털 학교기본정보(schoolInfo) 검색
// 인증키(NEIS_API_KEY)가 없어도 시험용으로 호출되지만 한 번에 5개까지만 나온다.

const ENDPOINT = "https://open.neis.go.kr/hub/schoolInfo";

/** 나이스 응답 한 줄 → 우리 schools 표 모양 */
export function toSchool(row) {
  let homepage = (row.HMPG_ADRES || "").trim();
  if (homepage && !/^https?:\/\//i.test(homepage)) homepage = "http://" + homepage;
  // "http://" 만 들어 있는 등 쓸모없는 값 정리
  if (/^https?:\/\/?$/i.test(homepage)) homepage = "";
  return {
    neis_office: row.ATPT_OFCDC_SC_CODE || null,
    neis_code: row.SD_SCHUL_CODE || null,
    name: row.SCHUL_NM || "",
    region: row.LCTN_SC_NM || null,
    level: row.SCHUL_KND_SC_NM || null,
    address: row.ORG_RDNMA || null,
    office_name: row.JU_ORG_NM || null,
    homepage,
  };
}

/** 나이스 JSON 응답 → { schools, total } (결과가 없으면 빈 목록) */
export function parseSchoolInfo(json) {
  if (json?.RESULT?.CODE === "INFO-200") return { schools: [], total: 0 }; // 해당하는 데이터 없음
  if (json?.RESULT?.CODE && json.RESULT.CODE !== "INFO-000") {
    throw new Error(`나이스 오류: ${json.RESULT.MESSAGE || json.RESULT.CODE}`);
  }
  const block = json?.schoolInfo;
  if (!Array.isArray(block)) return { schools: [], total: 0 };
  const head = block[0]?.head || [];
  const total = head.find((h) => h.list_total_count != null)?.list_total_count ?? 0;
  const result = head.find((h) => h.RESULT)?.RESULT;
  if (result && result.CODE !== "INFO-000") throw new Error(`나이스 오류: ${result.MESSAGE || result.CODE}`);
  const rows = block[1]?.row || [];
  return { schools: rows.map(toSchool), total };
}

/**
 * 학교 이름으로 검색.
 * @returns {Promise<{schools:object[], total:number, limited:boolean}>}
 */
export async function searchSchools(name, { key = process.env.NEIS_API_KEY, fetchImpl = fetch } = {}) {
  const q = String(name || "").trim();
  if (q.length < 2) return { schools: [], total: 0, limited: !key };
  const params = new URLSearchParams({ Type: "json", pIndex: "1", pSize: key ? "30" : "5", SCHUL_NM: q });
  if (key) params.set("KEY", key);
  const res = await fetchImpl(`${ENDPOINT}?${params}`, { signal: AbortSignal.timeout(10000), cache: "no-store" });
  if (!res.ok) throw new Error(`나이스 응답 ${res.status}`);
  const { schools, total } = parseSchoolInfo(await res.json());
  return { schools, total, limited: !key };
}
