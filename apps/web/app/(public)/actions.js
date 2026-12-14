"use server";
// 소개 페이지의 학교 추가 신청. 누구나 부를 수 있으므로 입력을 엄격히 검사하고, 하루 건수에 상한을 둔다.
// 개인정보는 받지 않는다(학교 이름·지역·한마디만).
import { getStore } from "@/lib/store";
import { REQUESTS_PER_DAY, validateSchoolRequest } from "@/lib/public-info";

export async function requestSchoolAction(_prev, formData) {
  const checked = validateSchoolRequest(Object.fromEntries(formData));
  if (checked.bot) return { ok: true }; // 자동 프로그램에는 성공처럼 보이고 저장하지 않는다
  if (!checked.ok) return { ok: false, error: checked.error };
  try {
    const store = getStore();
    const since = new Date(Date.now() - 86400000).toISOString();
    if ((await store.countSchoolRequestsSince(since)) >= REQUESTS_PER_DAY) {
      return { ok: false, error: "오늘은 신청이 많아 잠시 받지 않아요. 내일 다시 신청하거나 메일로 알려 주세요." };
    }
    await store.createSchoolRequest(checked.value);
    return { ok: true, school: checked.value.school_name };
  } catch {
    return { ok: false, error: "지금은 신청을 저장하지 못했어요. 아래 메일로 알려 주시면 확인할게요." };
  }
}
