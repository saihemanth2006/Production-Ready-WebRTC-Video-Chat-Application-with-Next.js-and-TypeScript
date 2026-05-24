export async function GET() {
  return Response.json(
    { status: "ok", message: "Application is running" },
    { status: 200 },
  );
}
