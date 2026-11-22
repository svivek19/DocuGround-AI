import { z } from "zod";

export const InviteMemberSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"], {
    errorMap: () => ({ message: "Role must be ADMIN, MEMBER, or VIEWER" }),
  }),
});

export type InviteMemberInput = z.infer<typeof InviteMemberSchema>;

export const UpdateMemberRoleSchema = z.object({
  role: z.enum(["OWNER", "ADMIN", "MEMBER", "VIEWER"], {
    errorMap: () => ({ message: "Role must be OWNER, ADMIN, MEMBER, or VIEWER" }),
  }),
});

export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleSchema>;

