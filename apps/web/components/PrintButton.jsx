"use client";

/** 인쇄 창 열기 버튼 (인쇄물에는 안 나온다) */
export default function PrintButton({ children = "인쇄하기" }) {
  return (
    <button type="button" className="pr-btn" onClick={() => window.print()}>
      {children}
    </button>
  );
}
