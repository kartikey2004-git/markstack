import { auth } from "@/modules/auth/auth-server";

import { toNextJsHandler } from "better-auth/next-js";

export const { POST, GET, DELETE, PATCH, PUT } = toNextJsHandler(auth);

