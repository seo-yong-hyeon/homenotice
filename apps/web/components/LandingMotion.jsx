"use client";

import { useEffect } from "react";

/**
 * 소개 페이지 움직임. 화면에는 아무것도 그리지 않고, 스크롤에 맞춰 표시만 바꾼다.
 * - [data-reveal]: 화면 아래쪽까지 오면 아래에서 떠오른다(.is-in).
 * - [data-tilt]: 화면 아래쪽에서는 뒤로 눕고, 올라올수록 바로 선다(--p 0→1).
 * - [data-story]: 키 큰 구역을 지나가는 동안 진행도(--p)와 장면 번호(data-step)를 알려 준다.
 * 움직임 줄이기 설정을 켠 사람이나 자바스크립트가 없으면 모든 내용이 처음부터 그대로 보인다.
 */
export default function LandingMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".lp");
    if (!root) return;
    root.classList.add("lp-motion");

    // 1) 떠오르기: 화면 아래 끝 근처까지 올라온(또는 이미 지나간) 것은 보이게.
    //    빠르게 건너뛰어도(메뉴 눌러 이동) 위쪽 내용이 숨은 채로 남지 않는다.
    let pending = [...document.querySelectorAll("[data-reveal]")];
    const reveal = (vh) => {
      if (!pending.length) return;
      pending = pending.filter((el) => {
        if (el.getBoundingClientRect().top < vh * 0.9) {
          el.classList.add("is-in");
          return false;
        }
        return true;
      });
    };

    // 2) 스크롤 진행도
    const tilts = [...document.querySelectorAll("[data-tilt]")];
    const stories = [...document.querySelectorAll("[data-story]")];
    const clamp = (v) => Math.min(1, Math.max(0, v));
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      reveal(vh);
      for (const el of tilts) {
        const top = el.getBoundingClientRect().top;
        el.style.setProperty("--p", clamp((vh - top) / (vh * 0.75)).toFixed(3));
      }
      for (const el of stories) {
        const r = el.getBoundingClientRect();
        const p = clamp(-r.top / Math.max(1, r.height - vh));
        const steps = Number(el.dataset.steps || 3);
        el.style.setProperty("--p", p.toFixed(3));
        el.dataset.step = String(Math.min(steps - 1, Math.floor(p * steps)));
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
      root.classList.remove("lp-motion");
    };
  }, []);
  return null;
}
