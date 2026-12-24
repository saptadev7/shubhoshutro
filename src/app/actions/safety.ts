"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { supportTickets } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import { supportTicketSchema } from "@/lib/validation";

export async function submitSupportTicketAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");

  const parsed = supportTicketSchema.safeParse({
    category: String(formData.get("category") ?? "other"),
    subject: String(formData.get("subject") ?? ""),
    message: String(formData.get("message") ?? ""),
    contact: String(formData.get("contact") ?? ""),
  });
  if (!parsed.success) return actionError("invalid");

  const contact = parsed.data.contact || user.phone || user.email || "";
  const db = await getDb();
  await db.insert(supportTickets).values({
    userId: user.id,
    name: user.phone || user.email || "Member",
    contact,
    category: parsed.data.category,
    subject: parsed.data.subject,
    message: parsed.data.message,
    status: "open",
  });

  revalidatePath("/safety");
  revalidatePath("/admin/support");
  return actionSuccess("support_submitted");
}
