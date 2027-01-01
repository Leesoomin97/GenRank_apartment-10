import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getRoomConfig } from "@/data/rooms";

export function proxy(request: NextRequest) {
  const parts = request.nextUrl.pathname.split("/");
  const floor = parts[2];
  const itemId = parts[3];
  const room = /^(?:[1-9]|10)$/.test(floor) ? getRoomConfig(Number(floor)) : undefined;
  if (!room?.items.some((item) => item.id === itemId)) {
    return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return NextResponse.next();
}

export const config = { matcher: "/floor/:floor/:itemId" };
