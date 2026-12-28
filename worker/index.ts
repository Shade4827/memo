import { AccessError, requireAccess } from "./access";
import { handleApi } from "./api";
import type { Env } from "./env";
import { errorResponse } from "./http";
import { HttpError } from "./http";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      await requireAccess(request, env);
    } catch (error) {
      if (error instanceof AccessError) {
        return errorResponse(error.message, error.status);
      }
      return errorResponse("認証に失敗しました", 403);
    }

    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (error) {
        if (error instanceof HttpError) {
          return errorResponse(error.message, error.status);
        }
        const message = error instanceof Error ? error.message : "サーバーエラー";
        return errorResponse(message, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
