"use server";
// 학교 추가 신청 처리. 서버 액션은 밖에서 직접 부를 수 있으므로 맨 앞에서 운영자인지 확인한다.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";

const STATUSES = ["new", "done", "rejected"];

export async function setRequestStatusAction(formData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status"));
  if (!Number.isInteger(id) || !STATUSES.includes(status)) return;
  await getStore().updateSchoolRequest(id, { status });
  revalidatePath("/admin/requests");
}

export async function deleteRequestAction(formData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  await getStore().deleteSchoolRequest(id);
  revalidatePath("/admin/requests");
}
