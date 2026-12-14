"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { sendNoticeAction } from "../actions";

const TITLE_MAX = 100; // lib/notice.js 의 NOTICE_TITLE_MAX
const BODY_MAX = 2000; // lib/notice.js 의 NOTICE_BODY_MAX

/** 학교 공지 쓰기: 저장하면 이 학교를 구독한 기기에 바로 알림이 간다 */
export default function NoticeForm({ schoolId, schoolName }) {
  const [state, action, pending] = useActionState(sendNoticeAction, null);
  const formRef = useRef(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  // 보낸 뒤에는 칸을 비운다(같은 공지를 두 번 보내지 않게). 오류일 때는 쓴 내용을 그대로 둔다.
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      setTitle("");
      setBody("");
    }
  }, [state?.at, state?.ok]);

  return (
    <form ref={formRef} action={action} className="stack">
      <input type="hidden" name="schoolId" value={schoolId} />
      <div className="field">
        <label htmlFor="notice-title">제목</label>
        <input
          id="notice-title"
          name="title"
          type="text"
          required
          maxLength={TITLE_MAX}
          placeholder="예: 내일(12일) 기말고사로 4교시 단축 수업"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <span className="hint">알림에 “{schoolName} 공지”와 함께 이 제목이 보여요. {[...title].length}/{TITLE_MAX}자</span>
      </div>
      <div className="field">
        <label htmlFor="notice-body">내용</label>
        <textarea
          id="notice-body"
          name="body"
          required
          rows={6}
          maxLength={BODY_MAX}
          placeholder="학부모·학생이 앱에서 “공지 내용 보기”를 누르면 보이는 내용이에요."
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <span className="hint">
          누구나 볼 수 있는 공지예요. 학생 이름·전화번호 같은 개인정보는 쓰지 마세요. {[...body].length}/{BODY_MAX}자
        </span>
      </div>
      <label className="row" style={{ gap: 8, cursor: "pointer" }}>
        <input type="checkbox" name="confirm" required style={{ width: 20, height: 20, accentColor: "var(--primary)" }} />
        저장하면 이 학교를 구독한 모든 기기에 알림이 바로 가는 것을 확인했어요
      </label>
      <div className="row">
        <button className="btn btn-primary" disabled={pending}>{pending ? "보내는 중…" : "공지 보내기"}</button>
        <span role="status" className="small">
          {state?.ok && (
            <span style={{ color: "var(--ok)" }}>
              {state.message}{" "}
              <a href={state.url} target="_blank" rel="noreferrer">공지 보기</a>
            </span>
          )}
          {state?.error && <span style={{ color: "var(--danger)" }}>{state.error}</span>}
        </span>
      </div>
    </form>
  );
}
