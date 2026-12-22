import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.SEED_ADMIN_EMAIL;
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
const adminName = process.env.SEED_ADMIN_FULL_NAME || "Vivid Admin";
const adminPhone = process.env.SEED_ADMIN_PHONE || "9000000000";

if (!url || !serviceKey || !adminEmail || !adminPassword) {
  console.error(
    "Missing env vars. Required: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD"
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log("Seeding default categories...");
  const categories = ["Feedback", "Social", "Content", "Surveys", "Bug Report"];
  for (const name of categories) {
    await supabase.from("categories").upsert({ name, is_active: true }, { onConflict: "name" });
  }

  console.log("Creating admin auth user...");
  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
    user_metadata: { full_name: adminName, phone: adminPhone },
  });

  if (createError && !createError.message.toLowerCase().includes("already")) {
    throw createError;
  }

  let adminId = created?.user?.id;
  if (!adminId) {
    const { data: list } = await supabase.auth.admin.listUsers();
    adminId = list?.users.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase())?.id;
  }

  if (!adminId) {
    throw new Error("Could not resolve admin user ID.");
  }

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: adminId,
    full_name: adminName,
    phone: adminPhone,
    email: adminEmail.toLowerCase(),
    role: "admin",
    status: "approved",
    status_reason: null,
  });

  if (profileError) throw profileError;

  console.log("Seed complete! Admin account ready:", adminEmail);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
