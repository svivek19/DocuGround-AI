import { describe, it, expect, vi } from "vitest";
import { canManageRole, hasPermission } from "@/lib/auth/rbac";
import { InviteMemberSchema, UpdateMemberRoleSchema } from "@/schemas/members";

describe("Member Management & RBAC Enforcement", () => {
  describe("InviteMemberSchema Validation", () => {
    it("accepts valid email and allowed roles", () => {
      const valid = InviteMemberSchema.parse({
        email: "engineer@company.com",
        role: "MEMBER",
      });
      expect(valid.email).toBe("engineer@company.com");
      expect(valid.role).toBe("MEMBER");
    });

    it("rejects invalid email formats", () => {
      expect(() =>
        InviteMemberSchema.parse({
          email: "not-an-email",
          role: "MEMBER",
        })
      ).toThrow();
    });

    it("rejects inviting directly as OWNER", () => {
      expect(() =>
        InviteMemberSchema.parse({
          email: "boss@company.com",
          role: "OWNER",
        })
      ).toThrow();
    });
  });

  describe("UpdateMemberRoleSchema Validation", () => {
    it("accepts all valid workspace roles", () => {
      for (const role of ["OWNER", "ADMIN", "MEMBER", "VIEWER"]) {
        const parsed = UpdateMemberRoleSchema.parse({ role });
        expect(parsed.role).toBe(role);
      }
    });

    it("rejects unknown roles", () => {
      expect(() => UpdateMemberRoleSchema.parse({ role: "SUPERUSER" })).toThrow();
    });
  });

  describe("Role Hierarchy & Last-Owner Protection Rules", () => {
    it("allows OWNER to assign or modify any role", () => {
      expect(canManageRole("OWNER", "ADMIN", "MEMBER")).toBe(true);
      expect(canManageRole("OWNER", "MEMBER", "ADMIN")).toBe(true);
      expect(canManageRole("OWNER", "MEMBER", "OWNER")).toBe(true);
    });

    it("allows ADMIN to manage MEMBER and VIEWER", () => {
      expect(canManageRole("ADMIN", "MEMBER", "VIEWER")).toBe(true);
      expect(canManageRole("ADMIN", "VIEWER", "MEMBER")).toBe(true);
    });

    it("prevents ADMIN from promoting anyone to OWNER or ADMIN", () => {
      expect(canManageRole("ADMIN", "MEMBER", "OWNER")).toBe(false);
      expect(canManageRole("ADMIN", "MEMBER", "ADMIN")).toBe(false);
    });

    it("prevents ADMIN from managing or demoting an OWNER", () => {
      expect(canManageRole("ADMIN", "OWNER", "MEMBER")).toBe(false);
    });

    it("prevents MEMBER or VIEWER from managing any roles", () => {
      expect(canManageRole("MEMBER", "VIEWER", "MEMBER")).toBe(false);
      expect(canManageRole("VIEWER", "VIEWER", "MEMBER")).toBe(false);
    });
  });

  describe("Member Management Permissions", () => {
    it("grants member management only to OWNER and ADMIN", () => {
      expect(hasPermission("OWNER", "members:invite")).toBe(true);
      expect(hasPermission("OWNER", "members:update_role")).toBe(true);
      expect(hasPermission("OWNER", "members:remove")).toBe(true);

      expect(hasPermission("ADMIN", "members:invite")).toBe(true);
      expect(hasPermission("ADMIN", "members:update_role")).toBe(true);
      expect(hasPermission("ADMIN", "members:remove")).toBe(true);

      expect(hasPermission("MEMBER", "members:invite")).toBe(false);
      expect(hasPermission("MEMBER", "members:update_role")).toBe(false);
      expect(hasPermission("MEMBER", "members:remove")).toBe(false);

      expect(hasPermission("VIEWER", "members:invite")).toBe(false);
      expect(hasPermission("VIEWER", "members:update_role")).toBe(false);
      expect(hasPermission("VIEWER", "members:remove")).toBe(false);
    });

    it("allows all active roles to view member list", () => {
      expect(hasPermission("OWNER", "members:read")).toBe(true);
      expect(hasPermission("ADMIN", "members:read")).toBe(true);
      expect(hasPermission("MEMBER", "members:read")).toBe(true);
      expect(hasPermission("VIEWER", "members:read")).toBe(true);
    });
  });
});

