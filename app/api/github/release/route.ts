
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { isAllowedRepo } from "@/lib/release-repo";

export async function GET(request: NextRequest) {
  const refused = await requireAdmin(request);
  if (refused) return refused;

  const repo = request.nextUrl.searchParams.get("repo");

  if (!repo || !isAllowedRepo(repo)) {
    return NextResponse.json({ error: "Repo not allowed" }, { status: 403 });
  }

  const token = process.env.GITHUB_TOKEN;

  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(
    `https://api.github.com/repos/${repo}/releases/latest`,
    { headers }
  );

  if (!res.ok) {
    const status = res.status === 404 ? 404 : 502;
    return NextResponse.json(
      { error: `GitHub returned ${res.status}` },
      { status }
    );
  }

  const data = await res.json();
  return NextResponse.json(data);
}
