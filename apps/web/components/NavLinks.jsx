"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "학교 목록", exact: true },
  { href: "/admin/schools/new", label: "학교 등록" },
  { href: "/admin/requests", label: "추가 신청" },
  { href: "/admin/logs", label: "수집 기록" },
];

export default function NavLinks() {
  const path = usePathname();
  return LINKS.map((l) => {
    const on = l.exact ? path === l.href : path.startsWith(l.href);
    return (
      <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined}>
        {l.label}
      </Link>
    );
  });
}
