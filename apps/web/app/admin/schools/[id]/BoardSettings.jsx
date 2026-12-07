"use client";
import { useActionState } from "react";
import { updateBoardAction } from "../actions";

export default function BoardSettings({ schoolId, board }) {
  const [state, action, pending] = useActionState(updateBoardAction, null);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="schoolId" value={schoolId} />
      <input type="hidden" name="boardId" value={board.id} />
      <div className="grid grid-2">
        <div className="field">
          <label htmlFor={`label-${board.id}`}>게시판 이름 (앱에 표시)</label>
          <input id={`label-${board.id}`} name="label" type="text" defaultValue={board.label} maxLength={40} />
        </div>
        <div className="field">
          <label htmlFor={`int-${board.id}`}>확인 간격(분)</label>
          <input id={`int-${board.id}`} name="interval_minutes" type="number" min={10} max={1440} step={5} defaultValue={board.interval_minutes} />
          <span className="hint">학교 홈페이지 예의상 10분보다 짧게는 할 수 없어요.</span>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`kw-${board.id}`}>알림 제외 단어</label>
        <input id={`kw-${board.id}`} name="exclude_keywords" type="text" defaultValue={(board.exclude_keywords || []).join(", ")} placeholder="예: 급식, 식단표" />
        <span className="hint">제목에 이 단어가 있으면 알림만 보내지 않아요(목록에는 보임). 쉼표로 구분.</span>
      </div>
      <label className="row" style={{ gap: 8, cursor: "pointer" }}>
        <input type="checkbox" name="enabled" defaultChecked={board.enabled} style={{ width: 20, height: 20, accentColor: "var(--primary)" }} />
        이 게시판 수집하기
      </label>
      <div className="row">
        <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "저장 중…" : "설정 저장"}</button>
        <span role="status" className="small">
          {state?.ok && <span style={{ color: "var(--ok)" }}>저장했어요</span>}
          {state?.error && <span style={{ color: "var(--danger)" }}>{state.error}</span>}
        </span>
      </div>
    </form>
  );
}
