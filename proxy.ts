import { NextResponse, type NextRequest } from "next/server";

// حماية بسيطة للتجربة: النصوص المنقولة من المصادر لا تُعرض للعموم قبل إذن أصحابها.
export function proxy(req: NextRequest) {
  const pass = process.env.APP_PASSWORD;
  if (!pass) return NextResponse.next();
  const user = process.env.APP_USER || "takhrij";
  const header = req.headers.get("authorization") || "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const [u, p] = atob(encoded).split(":");
    if (u === user && p === pass) return NextResponse.next();
  }
  return new NextResponse("مطلوب تسجيل الدخول", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="takhrij", charset="UTF-8"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
