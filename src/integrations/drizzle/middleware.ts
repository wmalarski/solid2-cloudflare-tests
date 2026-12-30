import { factory } from "~/worker/factory";
import { initDrizzleConnect } from "./init";

export const dbMiddleware = factory.defineMiddleware((context, next) => {
  const db = initDrizzleConnect(context.env);

  context.set("db", db);

  return next();
});
