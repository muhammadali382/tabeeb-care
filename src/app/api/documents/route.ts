import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { getSessionFromRequest } from "@/server/security/auth";
import { handleApiError, NO_STORE_HEADERS, ServiceError } from "@/server/services/errors";
import { checkRateLimit } from "@/server/security/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const actor = await getSessionFromRequest(req);
    if (actor?.role !== "patient") throw new ServiceError("Patient account required.", 403);
    if (!checkRateLimit("upload:" + actor.sub, 10, 3600000).allowed)
      throw new ServiceError("Upload limit reached.", 429);
    const data = await req.formData(),
      file = data.get("file"),
      title = String(data.get("title") ?? "").trim();
    if (!(file instanceof File) || !title || title.length > 100 || file.size > 3000000)
      throw new ServiceError("Choose a document up to 3 MB and a title.");
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime =
      bytes.subarray(0, 5).toString() === "%PDF-"
        ? "application/pdf"
        : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
          ? "image/png"
          : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
            ? "image/jpeg"
            : null;
    if (!mime) throw new ServiceError("Choose a JPG, PNG or PDF file.", 415);
    await (
      await getDb()
    ).query("INSERT INTO documents(owner_id,title,mime,contents) VALUES($1,$2,$3,$4)", [
      actor.sub,
      title,
      mime,
      bytes,
    ]);
    return NextResponse.json({ success: true }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, "Upload");
  }
}
export async function GET(req: NextRequest) {
  try {
    const actor = await getSessionFromRequest(req);
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!actor || !Number.isSafeInteger(id)) throw new ServiceError("Unavailable", 404);
    const file = await (
      await getDb()
    ).transaction(async (tx) => {
      const {
        rows: [doc],
      } = await tx.query<{ mime: string; contents: Uint8Array }>(
        `SELECT mime,contents FROM documents x WHERE x.id=$1 AND
      (x.owner_id=$2 OR EXISTS(SELECT 1 FROM attachments t JOIN appointments a ON t.appointment_id=a.id
      JOIN slots s ON a.slot_id=s.id JOIN doctors d ON d.user_id=s.doctor_id WHERE t.document_id=x.id
      AND a.status='booked' AND s.doctor_id=$2 AND d.state='approved'))`,
        [id, actor.sub],
      );
      if (!doc) throw new ServiceError("Unavailable", 404);
      await tx.query("INSERT INTO audit_events(actor_id,action,target) VALUES($1,'download',$2)", [
        actor.sub,
        id,
      ]);
      return doc;
    });
    return new Response(new Uint8Array(file.contents), {
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": file.mime,
        "Content-Disposition": `attachment; filename="record-${id}.${file.mime.split("/")[1]}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error, "Download");
  }
}
