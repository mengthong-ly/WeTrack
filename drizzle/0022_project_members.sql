CREATE TABLE "project_member" (
	"project_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_member_project_id_user_id_pk" PRIMARY KEY("project_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "project_member" ADD CONSTRAINT "project_member_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_member" ADD CONSTRAINT "project_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_member_user_idx" ON "project_member" USING btree ("user_id");--> statement-breakpoint
-- Everyone already working on a project is in it: whoever its tasks are assigned to, and whoever created it (from the log).
INSERT INTO "project_member" ("project_id", "user_id")
SELECT t."project_id", a."user_id" FROM "task_assignee" a JOIN "task" t ON t."id" = a."task_id"
UNION
SELECT p."id", l."actor_id" FROM "log" l JOIN "project" p ON p."id" = l."target_id" WHERE l."action" = 'project.create' AND l."actor_id" IS NOT NULL
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- A project nobody is in yet starts with the workspace's owner.
INSERT INTO "project_member" ("project_id", "user_id")
SELECT p."id", m."user_id" FROM "project" p JOIN "member" m ON m."organization_id" = p."organization_id" AND m."role" = 'owner'
WHERE NOT EXISTS (SELECT 1 FROM "project_member" x WHERE x."project_id" = p."id")
ON CONFLICT DO NOTHING;
