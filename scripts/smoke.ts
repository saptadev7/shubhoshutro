/**
 * End-to-end smoke test against a production build.
 *
 *   pnpm build && pnpm smoke
 *
 * Starts `next start` on a spare port, creates short-lived sessions for the
 * seeded demo accounts, probes every member, manager, admin and API surface,
 * then removes the temporary sessions. Database state is otherwise untouched
 * (except marking the demo chat read when its message endpoint is probed).
 */
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, or } from "drizzle-orm";
import { closeDb, getDb } from "../src/db";
import {
  connections,
  conversations,
  locations,
  profileManagers,
  profilePhotos,
  profiles,
  sessions,
  users,
} from "../src/db/schema";

const PORT = process.env.SMOKE_PORT ?? "3417";
const BASE = `http://127.0.0.1:${PORT}`;

type Account = {
  label: string;
  phone: string;
  token: string;
  hash: string;
  userId: string;
};

function tokenFor(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: createHash("sha256").update(token).digest("hex") };
}

async function waitForServer(timeoutMs = 90_000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(BASE, { redirect: "manual" });
      if (res.status < 500) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Server did not start within ${timeoutMs}ms`);
}

function killTree(pid: number | undefined) {
  if (!pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      try {
        process.kill(pid, "SIGTERM");
      } catch {
        // Already gone.
      }
    }
  }
}

async function main() {
  const db = await getDb();

  // ---- Prepare temporary sessions and fixtures -----------------------------
  const phones = {
    ananya: "9830000001",
    saptarshi: "9830000011",
    admin: "9000000000",
    ishan: "9830000010",
  } as const;
  const accountLabels: Record<keyof typeof phones, string> = {
    ananya: "Ananya (member)",
    saptarshi: "Saptarshi (member)",
    admin: "Admin",
    ishan: "Ishan (member)",
  };

  const accounts: Record<keyof typeof phones, Account> = {} as Record<keyof typeof phones, Account>;
  for (const key of Object.keys(phones) as (keyof typeof phones)[]) {
    const rows = await db.select().from(users).where(eq(users.phone, phones[key])).limit(1);
    if (!rows[0]) throw new Error(`Seed user ${phones[key]} not found. Run pnpm db:seed -- --reset first.`);
    const { token, hash } = tokenFor();
    accounts[key] = {
      label: accountLabels[key],
      phone: phones[key],
      token,
      hash,
      userId: rows[0].id,
    };
  }

  const allProfiles = await db.select().from(profiles);
  const ananyaProfile = allProfiles.find((p) => p.userId === accounts.ananya.userId);
  if (!ananyaProfile) throw new Error("Ananya's profile not found.");
  const saptarshiProfile = allProfiles.find((p) => p.userId === accounts.saptarshi.userId);
  if (!saptarshiProfile) throw new Error("Saptarshi's profile not found.");
  const otherApproved = allProfiles.find(
    (p) =>
      p.gender !== ananyaProfile.gender &&
      p.status === "approved" &&
      p.visibility !== "hidden" &&
      p.id !== saptarshiProfile.id,
  );
  const pendingProfile = allProfiles.find((p) => p.status === "pending");
  const approvedPhoto = await db
    .select()
    .from(profilePhotos)
    .where(and(eq(profilePhotos.profileId, ananyaProfile.id), eq(profilePhotos.status, "approved")))
    .limit(1);
  const ananyaConversation = (
    await db.select().from(conversations).where(eq(conversations.profileAId, ananyaProfile.id)).limit(1)
  )[0] ??
    (await db.select().from(conversations).where(eq(conversations.profileBId, ananyaProfile.id)).limit(1))[0];
  const activeLocations = await db.select().from(locations).where(eq(locations.isActive, true)).limit(2);
  const activeLocation = activeLocations[0];

  const managerUserId = accounts.saptarshi.userId;
  const managerRowId = `smoke-mgr-${Date.now()}`;
  const existingManager = await db
    .select()
    .from(profileManagers)
    .where(and(eq(profileManagers.profileId, ananyaProfile.id), eq(profileManagers.managerUserId, managerUserId)))
    .limit(1);
  let createdManager = false;
  if (!existingManager[0]) {
    await db.insert(profileManagers).values({
      id: managerRowId,
      profileId: ananyaProfile.id,
      managerUserId,
      permissions: ["edit_profile", "shortlist"],
      status: "active",
    });
    createdManager = true;
  } else if (existingManager[0].status !== "active") {
    await db.update(profileManagers).set({ status: "active", revokedAt: null }).where(eq(profileManagers.id, existingManager[0].id));
  }

  for (const account of Object.values(accounts)) {
    await db.insert(sessions).values({
      tokenHash: account.hash,
      userId: account.userId,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      userAgent: "smoke-test",
    });
  }

  // What should a different member (Saptarshi) get for Ananya's photo?
  let ananyaSaptarshiConnected = false;
  if (saptarshiProfile) {
    const connRows = await db
      .select({ id: connections.id })
      .from(connections)
      .where(
        and(
          eq(connections.status, "active"),
          or(
            and(
              eq(connections.profileAId, ananyaProfile.id),
              eq(connections.profileBId, saptarshiProfile.id),
            ),
            and(
              eq(connections.profileAId, saptarshiProfile.id),
              eq(connections.profileBId, ananyaProfile.id),
            ),
          ),
        ),
      )
      .limit(1);
    ananyaSaptarshiConnected = connRows.length > 0;
  }
  const otherMemberMediaAllowed = Boolean(
    approvedPhoto[0] &&
      ananyaProfile.status === "approved" &&
      ananyaProfile.visibility !== "hidden" &&
      (ananyaProfile.photoVisibility === "all" ||
        (ananyaProfile.photoVisibility === "connections" && ananyaSaptarshiConnected)),
  );

  // The embedded PGlite directory can only be opened by one process at a time.
  await closeDb();

  // ---- Start the production server ----------------------------------------
  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "start", "--port", PORT], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      DEMO_MODE: "true",
      ALLOW_PGLITE_IN_PROD: "true",
      AUTH_SECRET: "smoke-test-secret-not-for-production-use",
      NEXT_PUBLIC_APP_URL: BASE,
      // Keep the server on the same embedded PGlite DB as the prep above.
      // An empty DATABASE_URL is preserved (not overridden by .env.local).
      DATABASE_URL: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverLog = "";
  server.stdout?.on("data", (chunk) => {
    serverLog += String(chunk);
  });
  server.stderr?.on("data", (chunk) => {
    serverLog += String(chunk);
  });

  let failures = 0;
  let total = 0;

  const get = async (
    path: string,
    options: { account?: Account; expect?: number | number[]; expectText?: string; contentType?: string } = {},
  ) => {
    total += 1;
    const expect = options.expect ?? 200;
    const allowed = Array.isArray(expect) ? expect : [expect];
    try {
      const res = await fetch(`${BASE}${path}`, {
        redirect: "manual",
        headers: options.account ? { cookie: `ss_session=${options.account.token}` } : {},
      });
      const type = res.headers.get("content-type") ?? "";
      const body = type.includes("text/html") || type.includes("json") || type.includes("text")
        ? await res.text()
        : "";
      const problems: string[] = [];
      if (!allowed.includes(res.status)) problems.push(`status ${res.status}, expected ${allowed.join("/")}`);
      if (options.expectText && !body.includes(options.expectText)) {
        problems.push(`missing text "${options.expectText}"`);
      }
      if (options.contentType && !type.includes(options.contentType)) {
        problems.push(`content-type "${type}"`);
      }
      const ok = problems.length === 0;
      if (!ok) failures += 1;
      const who = options.account ? options.account.label.split(" ")[0] : "guest";
      console.log(`${ok ? "  ok " : "FAIL "} [${who}] ${path} → ${res.status}${ok ? "" : ` (${problems.join("; ")})`}`);
      return { res, body };
    } catch (error) {
      failures += 1;
      console.log(`FAIL  [${options.account?.label ?? "guest"}] ${path} → ${String(error)}`);
      return { res: null, body: "" };
    }
  };

  try {
    await waitForServer();

    // Public pages
    console.log("\nPublic");
    await get("/");
    await get("/login");
    await get("/offline");
    await get("/legal/terms");
    await get("/legal/privacy");
    await get("/legal/guidelines");
    await get("/manifest.webmanifest");
    await get("/sw.js", { contentType: "javascript" });
    await get("/og-image.png", { contentType: "image/png" });
    await get("/api/health", { expectText: '"ok":true' });
    await get("/robots.txt", { contentType: "text/plain" });
    await get("/sitemap.xml", { contentType: "xml" });
    await get("/home", { expect: 307 });
    await get("/admin", { expect: 307 });
    await get("/api/conversations/does-not-exist/messages", { expect: 401 });

    // Member pages
    console.log("\nMember (Ananya)");
    await get("/home", { account: accounts.ananya });
    await get("/discover", { account: accounts.ananya });
    await get("/discover?q=Kolkata&sort=newest", { account: accounts.ananya });
    await get("/discover?page=2", { account: accounts.ananya, expect: 200 });
    await get("/discover?sort=relevance", { account: accounts.ananya });
    await get("/discover?sort=recent", { account: accounts.ananya });
    await get("/discover?sort=complete", { account: accounts.ananya });
    await get("/discover?minAge=24&maxAge=34&minHeight=150&maxHeight=190", { account: accounts.ananya });
    await get("/discover?zone=south_kolkata&settle=plan&marital=never_married", { account: accounts.ananya });
    await get("/discover?education=masters&occupation=Engineer&employment=private", { account: accounts.ananya });
    await get("/discover?diet=vegetarian&smoking=never&drinking=never", { account: accounts.ananya });
    await get("/discover?community=Bengali&caste=brahmin&familyType=nuclear", { account: accounts.ananya });
    await get("/discover?verified=1&hasPhoto=1&active=30&joined=90", { account: accounts.ananya });
    await get("/discover?settle=no_plan&sort=best", { account: accounts.ananya });
    if (activeLocation) {
      await get(`/discover?locality=${activeLocation.id}&zone=${activeLocation.zone}`, { account: accounts.ananya });
    }
    await get("/interests", { account: accounts.ananya });
    await get("/interests?tab=sent", { account: accounts.ananya });
    await get("/interests?tab=accepted", { account: accounts.ananya });
    await get("/shortlist", { account: accounts.ananya });
    await get("/notifications", { account: accounts.ananya });
    await get("/profile", { account: accounts.ananya });
    await get("/profile/edit", { account: accounts.ananya });
    await get("/profile/preferences", { account: accounts.ananya });
    await get("/profile/horoscope", { account: accounts.ananya });
    await get("/profile/photos", { account: accounts.ananya });
    await get("/profile/verification", { account: accounts.ananya });
    await get("/profile/biodata", { account: accounts.ananya });
    await get("/api/me/biodata", { account: accounts.ananya, contentType: "text/html" });
    await get("/api/me/export", { account: accounts.ananya, contentType: "application/json" });
    await get("/profile/recently-viewed", { account: accounts.ananya });
    await get("/settings/privacy", { account: accounts.ananya });
    await get("/settings/blocked", { account: accounts.ananya });
    await get("/settings", { account: accounts.ananya });
    await get("/biodata/does-not-exist", { expect: 404 });
    await get("/family", { account: accounts.ananya });
    await get("/safety", { account: accounts.ananya });
    await get("/messages", { account: accounts.ananya });
    if (otherApproved) {
      await get(`/profiles/${otherApproved.id}`, { account: accounts.ananya });
    }
    await get("/profiles/does-not-exist", { account: accounts.ananya, expect: 404 });
    if (ananyaConversation) {
      await get(`/messages/${ananyaConversation.id}`, { account: accounts.ananya });
      const msg = await get(`/api/conversations/${ananyaConversation.id}/messages`, { account: accounts.ananya });
      if (msg.res && msg.res.status === 200) {
        try {
          const data = JSON.parse(msg.body) as { messages?: unknown[]; connected?: boolean };
          console.log(`     messages=${data.messages?.length ?? "?"} connected=${data.connected}`);
        } catch {
          console.log("FAIL  message endpoint did not return JSON");
          failures += 1;
        }
      }
      // A member who is not part of this conversation must not be able to read it.
      const convUserIds = [ananyaConversation.profileAId, ananyaConversation.profileBId]
        .map((pid) => allProfiles.find((p) => p.id === pid)?.userId)
        .filter((u): u is string => Boolean(u));
      const memberAccounts = Object.values(accounts).filter((a) => a.userId !== accounts.admin.userId);
      const strangerAccount = memberAccounts.find((a) => !convUserIds.includes(a.userId));
      if (strangerAccount) {
        await get(`/api/conversations/${ananyaConversation.id}/messages`, {
          account: strangerAccount,
          expect: 404,
        });
      }
    } else {
      console.log("  (no seeded conversation for Ananya — chat detail/API skipped)");
    }
    await get("/messages/does-not-exist", { account: accounts.ananya, expect: 404 });
    if (approvedPhoto[0]) {
      await get(`/api/media/${approvedPhoto[0].id}`, { account: accounts.ananya, contentType: "image/" });
      await get(`/api/media/${approvedPhoto[0].id}`, { expect: 401 });
      await get(`/api/media/${approvedPhoto[0].id}`, {
        account: accounts.saptarshi,
        expect: otherMemberMediaAllowed ? 200 : 403,
        contentType: otherMemberMediaAllowed ? "image/" : undefined,
      });
    }

    // Manager pages (Saptarshi temporarily manages Ananya)
    console.log("\nFamily manager (Saptarshi → Ananya)");
    await get(`/family/members/${ananyaProfile.id}/edit`, { account: accounts.saptarshi });
    await get(`/family/members/${ananyaProfile.id}/shortlist`, { account: accounts.saptarshi });
    // Admin has no member profile, so the member-area onboarding guard redirects to /onboarding.
    await get(`/family/members/${ananyaProfile.id}/edit`, { account: accounts.admin, expect: 307 });
    await get(`/family/members/${ananyaProfile.id}/shortlist`, { account: accounts.admin, expect: 307 });

    // Admin pages
    console.log("\nAdmin");
    await get("/admin", { account: accounts.admin });
    await get("/admin/profiles", { account: accounts.admin });
    await get("/admin/profiles?tab=all&q=a", { account: accounts.admin });
    await get("/admin/photos", { account: accounts.admin });
    await get("/admin/reports", { account: accounts.admin });
    await get("/admin/reports?tab=all", { account: accounts.admin });
    await get("/admin/locations", { account: accounts.admin });
    await get("/admin/support", { account: accounts.admin });
    await get("/admin/support?status=closed&x=1", { account: accounts.admin });
    await get("/admin/users", { account: accounts.admin });
    await get("/admin/users?role=admin&q=9", { account: accounts.admin });
    await get("/admin/audit", { account: accounts.admin });
    await get("/admin/audit?page=2", { account: accounts.admin });
    if (pendingProfile) {
      await get(`/profiles/${pendingProfile.id}`, { account: accounts.admin, expect: [200, 307] });
    }
    // Regular members are redirected away from admin.
    await get("/admin", { account: accounts.ananya, expect: 307 });
    await get("/admin/users", { account: accounts.ananya, expect: 307 });

    // Unauthenticated member routes redirect to login.
    console.log("\nGuards");
    await get("/profile", { expect: 307 });
    await get("/messages", { expect: 307 });
    await get("/discover", { expect: 307 });
    await get("/admin/locations", { expect: 307 });
    await get("/api/media/anything", { expect: 401 });
  } finally {
    killTree(server.pid);
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // ---- Cleanup ----------------------------------------------------------
    const cleanupDb = await getDb();
    for (const account of Object.values(accounts)) {
      await cleanupDb.delete(sessions).where(eq(sessions.tokenHash, account.hash));
    }
    if (createdManager) {
      await cleanupDb.delete(profileManagers).where(eq(profileManagers.id, managerRowId));
    } else if (existingManager[0] && existingManager[0].status !== "active") {
      await cleanupDb
        .update(profileManagers)
        .set({ status: existingManager[0].status, revokedAt: existingManager[0].revokedAt })
        .where(eq(profileManagers.id, existingManager[0].id));
    }
    await closeDb();
  }

  console.log(`\n${total - failures}/${total} checks passed.`);
  if (activeLocation) {
    console.log(`(active locality sample: ${activeLocation.name})`);
  }
  if (failures > 0) {
    console.log("\n--- server output (tail) ---\n" + serverLog.split("\n").slice(-40).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
