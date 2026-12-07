"use server";
// 학교 등록·관리 서버 액션. 모두 맨 앞에서 운영자인지 확인한다(서버 액션은 외부에서 직접 부를 수 있음).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { searchSchools } from "@/lib/neis";
import { findBoards, previewBoard, validateBoardChoice, explainError } from "@/lib/boards";
import { parseKeywords, STATUSES } from "@/lib/store/shared";
import { appMode } from "@/lib/config";
import { fetchBoard } from "@homenotice/scraper";
import { diagnoseBoard } from "@/lib/diagnose";

const fail = (e) => ({ error: explainError(e) });

export async function searchSchoolsAction(query) {
  await requireAdmin();
  try {
    return await searchSchools(query);
  } catch (e) {
    return fail(e);
  }
}

/** 홈페이지(또는 게시판 주소) → 게시판 시스템과 가정통신문 게시판 후보 */
export async function findBoardsAction(input) {
  await requireAdmin();
  const s = String(input || "").trim();
  if (!s) return { error: { message: "홈페이지 주소를 입력해 주세요." } };
  try {
    return await findBoards(s);
  } catch (e) {
    return fail(e);
  }
}

export async function previewAction({ platform, config, excludeKeywords }) {
  await requireAdmin();
  try {
    const board = validateBoardChoice(platform, config);
    return await previewBoard({ ...board, excludeKeywords: parseKeywords(excludeKeywords) });
  } catch (e) {
    return fail(e);
  }
}

/** 학교 + 게시판 저장 (상태: 시작 전). 성공하면 학교 상세로 이동 */
export async function createSchoolAction(payload) {
  await requireAdmin();
  const r = await saveSchool(payload);
  if (r.error) return r;
  revalidatePath("/admin");
  redirect(`/admin/schools/${r.id}?created=1`);
}

/** 일괄 등록용: 저장만 하고 이동하지 않는다 */
export async function bulkSaveAction(payload) {
  await requireAdmin();
  const r = await saveSchool(payload);
  if (!r.error) revalidatePath("/admin");
  return r;
}

async function saveSchool(payload) {
  const store = getStore();
  try {
    const school = cleanSchool(payload.school);
    const board = validateBoardChoice(payload.board?.platform, payload.board?.config);
    const dup = await store.findDuplicate(school);
    if (dup) return { error: { message: `이미 등록된 학교예요: ${dup.name}` }, duplicateId: dup.id };
    const created = await store.createSchool({
      school,
      board: {
        ...board,
        label: String(payload.board?.label || "가정통신문").trim().slice(0, 40) || "가정통신문",
        exclude_keywords: parseKeywords(payload.excludeKeywords),
      },
    });
    return { id: created.id };
  } catch (e) {
    return fail(e);
  }
}

/**
 * 일괄 등록의 한 줄 확인: 학교 이름(나이스 검색) 또는 홈페이지 주소 → 학교 정보 + 추천 게시판.
 * @returns {{status:'ready'|'duplicate'|'ambiguous'|'notfound'|'noboard'|'error', ...}}
 */
export async function bulkCheckAction(line) {
  await requireAdmin();
  const input = String(line || "").trim().slice(0, 200);
  if (!input) return { status: "error", message: "빈 줄" };
  const store = getStore();
  try {
    let school;
    if (looksLikeAddress(input)) {
      school = { name: "", homepage: input };
    } else {
      const { schools } = await searchSchools(input);
      const exact = schools.filter((s) => s.name === input);
      const pick = exact.length === 1 ? exact[0] : schools.length === 1 ? schools[0] : null;
      if (!pick) {
        return schools.length
          ? { status: "ambiguous", message: `같은 이름이 여러 곳이에요: ${schools.slice(0, 4).map((s) => `${s.name}(${s.region})`).join(", ")}`, options: schools.slice(0, 5) }
          : { status: "notfound", message: "나이스에서 학교를 찾지 못했어요" };
      }
      if (!pick.homepage) return { status: "error", school: pick, message: "나이스에 홈페이지 주소가 없어요" };
      school = pick;
    }
    const dup = await store.findDuplicate(school);
    if (dup) return { status: "duplicate", school, duplicateId: dup.id, message: `이미 등록됨: ${dup.name}` };
    const found = await findBoards(school.homepage);
    if (!found.platform) return { status: "noboard", school, message: "아직 지원하지 않는 홈페이지 형식이에요" };
    const board = found.candidates[0];
    if (!board) return { status: "noboard", school, message: "“가정통신” 게시판을 자동으로 찾지 못했어요 (한 곳씩 등록 화면에서 골라 주세요)" };
    return { status: "ready", school, board, platformLabel: found.platformLabel, message: `${board.label} 게시판` };
  } catch (e) {
    return { status: "error", message: explainError(e).message };
  }
}

function looksLikeAddress(s) {
  return /:\/\//.test(s) || /^[\w.-]+\.(kr|com|net|org|ac\.kr|go\.kr)(\/|$)/i.test(s);
}

function cleanSchool(s = {}) {
  const name = String(s.name || "").trim().slice(0, 60);
  if (!name) throw new Error("학교 이름을 입력해 주세요.");
  let homepage = String(s.homepage || "").trim();
  if (!homepage) throw new Error("홈페이지 주소를 입력해 주세요.");
  if (!/^https?:\/\//i.test(homepage)) homepage = "http://" + homepage;
  try {
    homepage = new URL(homepage).href;
  } catch {
    throw new Error("홈페이지 주소 형식이 이상해요.");
  }
  const opt = (v, n = 40) => (v ? String(v).trim().slice(0, n) || null : null);
  return {
    name,
    homepage,
    neis_office: opt(s.neis_office, 10),
    neis_code: opt(s.neis_code, 20),
    region: opt(s.region),
    level: opt(s.level),
  };
}

export async function setStatusAction(formData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!STATUSES.includes(status)) throw new Error("잘못된 상태");
  await getStore().updateSchool(id, { status });
  revalidatePath("/admin");
  revalidatePath(`/admin/schools/${id}`);
}

export async function updateBoardAction(_prev, formData) {
  await requireAdmin();
  const schoolId = String(formData.get("schoolId"));
  try {
    const interval = Number(formData.get("interval_minutes"));
    await getStore().updateBoard(String(formData.get("boardId")), {
      label: String(formData.get("label") || "가정통신문").trim().slice(0, 40) || "가정통신문",
      exclude_keywords: parseKeywords(formData.get("exclude_keywords")),
      interval_minutes: Number.isFinite(interval) ? Math.min(1440, Math.max(10, Math.round(interval))) : 10,
      enabled: formData.get("enabled") === "on",
    });
  } catch (e) {
    return { error: explainError(e).message };
  }
  revalidatePath(`/admin/schools/${schoolId}`);
  revalidatePath("/admin");
  return { ok: true, at: Date.now() };
}

export async function deleteSchoolAction(formData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const confirmName = String(formData.get("confirm") || "").trim();
  const store = getStore();
  const school = await store.getSchool(id);
  if (!school) redirect("/admin");
  if (confirmName !== school.name) redirect(`/admin/schools/${id}?deleteError=1`);
  await store.deleteSchool(id);
  revalidatePath("/admin");
  redirect("/admin?deleted=1");
}

/**
 * 개발용 모드 전용 "수집 시험": 게시판을 한 번 읽어 글을 저장한다(알림은 보내지 않음).
 * 운영 환경의 실제 수집은 트랙 B(packages/core)를 /api/cron/crawl 에 연결해서 한다.
 */
export async function devCrawlAction(formData) {
  await requireAdmin();
  if (appMode() !== "dev") throw new Error("개발용 모드에서만 쓸 수 있어요");
  const store = getStore();
  const boardId = String(formData.get("boardId"));
  const schoolId = String(formData.get("schoolId"));
  const school = await store.getSchool(schoolId);
  const board = school?.boards.find((b) => b.id === boardId);
  if (!board) throw new Error("게시판을 찾을 수 없어요");
  const startedAt = new Date().toISOString();
  try {
    const { method, posts } = await fetchBoard({ platform: board.platform, config: board.config, excludeKeywords: board.exclude_keywords });
    await store.recordCrawl(boardId, { ok: true, method, posts, startedAt });
  } catch (e) {
    await store.recordCrawl(boardId, { ok: false, error: explainError(e).message, startedAt });
  }
  revalidatePath(`/admin/schools/${schoolId}`);
  revalidatePath("/admin");
  revalidatePath("/admin/logs");
}

/** 게시판 진단: 저장된 게시판을 단계별로 읽어 보고 어디서 막히는지 알려 준다(저장·알림 없음) */
export async function diagnoseAction(schoolId, boardId) {
  await requireAdmin();
  const school = await getStore().getSchool(String(schoolId));
  const board = school?.boards.find((b) => b.id === String(boardId));
  if (!board) return { error: { message: "게시판을 찾을 수 없어요" } };
  return diagnoseBoard({ homepage: school.homepage, board });
}
