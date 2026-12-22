import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ALLOWED_PROOF_MIME_TYPES, MAX_PROOF_FILE_BYTES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

const EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "user" || user.status !== "approved") {
    return NextResponse.json({ error: "Only approved users can upload proof." }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please attach an image file." }, { status: 400 });
  }

  if (!ALLOWED_PROOF_MIME_TYPES.includes(file.type as (typeof ALLOWED_PROOF_MIME_TYPES)[number])) {
    return NextResponse.json(
      { error: "Only JPG, PNG, or WebP images are allowed." },
      { status: 400 }
    );
  }

  if (file.size > MAX_PROOF_FILE_BYTES) {
    return NextResponse.json({ error: "File size must be 5 MB or less." }, { status: 400 });
  }

  const ext = EXT_MAP[file.type] || "png";
  const objectPath = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from("proofs")
    .upload(objectPath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ path: objectPath });
}
