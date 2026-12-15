import { NextResponse } from "next/server";
import { clearAuth } from "@/lib/store";

export async function POST() {
  clearAuth();
  return NextResponse.json({ ok: true });
}
