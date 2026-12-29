import { and, asc, desc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { sValidator } from "@hono/standard-validator";
import { factory } from "~/worker/factory";
import { accessTokenMiddleware, authorizedMiddleware } from "~/integrations/better-auth/middleware";
import { getSpotifyAlbum } from "~/integrations/spotify/fetch";
import { schema } from "~/integrations/drizzle/schema";
import {
  insertTaskSchema,
  selectTasksSchema,
  taskIdObjectSchema,
  updateTaskSchema,
} from "./contract";
import { taskInsertRateLimit } from "./rate-limit";
import { STATUS_REVIEWED, TASKS_PAGE_SIZE } from "../contract";
import { toTaskDto } from "./task-dto";

export const tasksRoute = factory
  .createApp()
  .use(authorizedMiddleware)
  .post(
    "/",
    accessTokenMiddleware,
    taskInsertRateLimit,
    sValidator("json", insertTaskSchema),
    async (context) => {
      const session = context.get("authorizedSession");
      const accessTokens = context.get("accessTokens");
      const json = context.req.valid("json");
      const db = context.get("db");

      const album = await getSpotifyAlbum({ albumId: json.albumId, accessTokens });

      if (!album) {
        throw new HTTPException(404, { message: "Album not found" });
      }

      const now = new Date();
      const [created] = await db
        .insert(schema.task)
        .values({
          createdAt: now,
          id: crypto.randomUUID(),
          note: json.note,
          preview: JSON.stringify(album.images),
          rate: json.rate,
          releaseDate: new Date(album.release_date),
          spotifyArtists: JSON.stringify(album.artists),
          spotifyId: album.id,
          spotifyUri: album.uri,
          status: json.status,
          title: album.name,
          updatedAt: now,
          url: album.external_urls.spotify,
          userId: session.userId,
        })
        .onConflictDoNothing({ target: [schema.task.userId, schema.task.spotifyId] })
        .returning();

      if (!created) {
        throw new HTTPException(409, { message: "This album is already in your tasks" });
      }

      return context.json(toTaskDto(created), 201);
    },
  )
  .put(
    "/:taskId",
    sValidator("param", taskIdObjectSchema),
    sValidator("json", updateTaskSchema),
    async (context) => {
      const session = context.get("authorizedSession");
      const taskId = context.req.valid("param").taskId;
      const json = context.req.valid("json");
      const db = context.get("db");

      const [existing] = await db
        .select()
        .from(schema.task)
        .where(and(eq(schema.task.id, taskId), eq(schema.task.userId, session.userId)))
        .limit(1);

      if (!existing) {
        throw new HTTPException(404, { message: "Task not found" });
      }

      const [updated] = await db
        .update(schema.task)
        .set({
          doneAt: json.status === STATUS_REVIEWED ? (existing.doneAt ?? new Date()) : null,
          note: json.note,
          rate: json.rate,
          status: json.status,
          updatedAt: new Date(),
        })
        .where(and(eq(schema.task.id, taskId), eq(schema.task.userId, session.userId)))
        .returning();

      if (!updated) {
        throw new HTTPException(404, { message: "Task not found" });
      }

      return context.json(toTaskDto(updated));
    },
  )
  .delete("/:taskId", sValidator("param", taskIdObjectSchema), async (context) => {
    const session = context.get("authorizedSession");
    const taskId = context.req.valid("param").taskId;
    const db = context.get("db");

    const [deleted] = await db
      .delete(schema.task)
      .where(and(eq(schema.task.id, taskId), eq(schema.task.userId, session.userId)))
      .returning({ id: schema.task.id });

    if (!deleted) {
      throw new HTTPException(404, { message: "Task not found" });
    }

    return context.body(null, 204);
  })
  .get("/", sValidator("query", selectTasksSchema), async (context) => {
    const session = context.get("authorizedSession");
    const query = context.req.valid("query");
    const db = context.get("db");
    const page = query.page ?? 0;

    const rows = await db
      .select()
      .from(schema.task)
      .where(and(eq(schema.task.status, query.status), eq(schema.task.userId, session.userId)))
      .orderBy(
        desc(sql`${schema.task.randomValue} > ${query.startSeed}`),
        asc(schema.task.randomValue),
        asc(schema.task.id),
      )
      .limit(TASKS_PAGE_SIZE + 1)
      .offset(TASKS_PAGE_SIZE * page);

    return context.json({
      hasNext: rows.length > TASKS_PAGE_SIZE,
      items: rows.slice(0, TASKS_PAGE_SIZE).map(toTaskDto),
    });
  });
