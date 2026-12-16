import { createRoom, serverFailure } from "@/lib/rooms";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try { return await createRoom(request); } catch (error) { return serverFailure(error); }
}
