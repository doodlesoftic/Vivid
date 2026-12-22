import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { filename } = await context.params;
  const decodedPath = decodeURIComponent(filename);

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("proofs")
    .createSignedUrl(decodedPath, 300);

  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Not found or access denied" }, { status: 404 });
  }

  return NextResponse.redirect(data.signedUrl);
}
