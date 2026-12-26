import { redirect } from "next/navigation";

// Biodata is now downloaded directly from the profile page (GET /api/me/biodata).
export default function LegacyBiodataPage() {
  redirect("/profile");
}
