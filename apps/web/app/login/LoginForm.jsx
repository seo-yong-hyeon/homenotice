"use client";
import { useActionState } from "react";
import { signIn } from "./actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="stack">
      <div className="field">
        <label htmlFor="email">이메일</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className="field">
        <label htmlFor="password">비밀번호</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state?.error && <p className="notice bad" role="alert">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending} style={{ width: "100%" }}>
        {pending ? <span className="spinner" aria-hidden /> : null} 로그인
      </button>
    </form>
  );
}
