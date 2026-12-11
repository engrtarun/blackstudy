import { listAdminAudit } from "@/lib/admin-audit";
import { logAdminAction } from "@/lib/admin-audit";
import { auditActionLabel, maskIpHash } from "@/lib/admin-audit-format";
import { getAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Spreadsheet apps run a leading =, +, - or @ even inside quotes, so defuse it.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

export async function GET(request: Request) {
  if (!(await getAdminSession())) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const action = url.searchParams.get("action") || undefined;
  const targetType = url.searchParams.get("targetType") || undefined;
  const days = Number(url.searchParams.get("days")) || undefined;

  const { items } = await listAdminAudit({ action, targetType, days, limit: 250 });

  await logAdminAction({
    action: "audit.export",
    targetType: "system",
    targetLabel: "admin_audit_log",
    metadata: { rows: items.length, action, targetType, days },
  });

  const header = [
    "created_at",
    "action",
    "action_label",
    "target_type",
    "target_id",
    "target_label",
    "reason",
    "ip_hash_prefix",
    "metadata",
  ].join(",");

  const rows = items.map((item) =>
    [
      item.createdAt,
      item.action,
      auditActionLabel(item.action),
      item.targetType,
      item.targetId,
      item.targetLabel,
      item.reason,
      maskIpHash(item.ipHash),
      item.metadata,
    ]
      .map(csvCell)
      .join(","),
  );

  return new Response([header, ...rows].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="blackstudy-audit-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
