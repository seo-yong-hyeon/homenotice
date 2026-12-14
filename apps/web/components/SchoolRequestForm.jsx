"use client";

import { useActionState } from "react";
import { requestSchoolAction } from "@/app/(public)/actions";

/** 학교 추가 신청 양식. 이름·전화번호 같은 개인정보 칸은 없다. */
export default function SchoolRequestForm({ contact }) {
  const [state, action, pending] = useActionState(requestSchoolAction, null);

  if (state?.ok) {
    return (
      <div className="lp-req-done" role="status">
        <b>신청을 받았어요 🙌</b>
        <p>{state.school ? `‘${state.school}’ 게시판을 확인해서` : "게시판을 확인해서"} 등록할 수 있으면 학교 목록에 추가할게요.</p>
      </div>
    );
  }

  return (
    <form action={action} className="lp-req-form">
      <div className="lp-req-fields">
        <label>
          <span>학교 이름 *</span>
          <input name="school_name" required minLength={2} maxLength={60} placeholder="예: ○○중학교" autoComplete="off" />
        </label>
        <label>
          <span>지역</span>
          <input name="region" maxLength={30} placeholder="예: 강원 원주시" autoComplete="off" />
        </label>
        <label className="lp-req-note">
          <span>한마디 (선택)</span>
          <input name="note" maxLength={300} placeholder="예: 학교 홈페이지 주소를 알면 적어 주세요" autoComplete="off" />
        </label>
        {/* 사람 눈에는 안 보이는 칸: 자동 프로그램이 채우면 거른다 */}
        <label className="lp-hp" aria-hidden="true">
          웹사이트 <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="lp-req-bottom">
        <p>
          이름·연락처는 받지 않아요. 등록 여부는 학교 목록에서 확인해 주세요.
          {contact ? (
            <>
              {" "}답장이 필요하면 <a href={`mailto:${contact}?subject=${encodeURIComponent("[컴알림] 학교 추가 요청")}`}>메일</a>로 보내 주세요.
            </>
          ) : null}
        </p>
        <button className="lp-btn lp-btn-grad" disabled={pending}>
          {pending ? "보내는 중…" : "추가 신청하기"} <span className="lp-arrow" aria-hidden>→</span>
        </button>
      </div>
      {state?.error ? <p className="lp-req-error" role="alert">{state.error}</p> : null}
    </form>
  );
}
