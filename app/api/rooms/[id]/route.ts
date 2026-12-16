import { getRoom, updateRoom, serverFailure } from "@/lib/rooms";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try { return await getRoom(request, (await context.params).id); } catch (error) { return serverFailure(error); }
}
export async function PATCH(request: Request, context: Context) {
  try { return await updateRoom(request, (await context.params).id); } catch (error) { return serverFailure(error); }
}
