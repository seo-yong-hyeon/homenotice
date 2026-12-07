"use server";
import { redirect } from "next/navigation";
import { createAuthClient } from "@/lib/supabase/server";
import { appMode, adminEmails } from "@/lib/config";

export async function signIn(_prev, formData) {
  if (appMode() !== "supabase") redirect("/admin");
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  if (!email || !password) return { error: "이메일과 비밀번호를 입력해 주세요." };
  const allowed = adminEmails();
  if (allowed.length && !allowed.includes(email)) return { error: "운영자로 등록된 이메일이 아니에요." };
  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "이메일 또는 비밀번호가 맞지 않아요." };
  redirect("/admin");
}

export async function signOut() {
  if (appMode() === "supabase") {
    const supabase = await createAuthClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
