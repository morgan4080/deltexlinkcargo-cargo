const { timingSafeEqual, randomUUID } = require("node:crypto");
module.exports = {
  async customerAccess(ctx) {
    const secret = process.env.ACCOUNT_BRIDGE_SECRET;
    const token = Buffer.from(ctx.get("x-deltex-bridge"));
    if (
      !secret ||
      secret.length < 32 ||
      token.length !== Buffer.byteLength(secret) ||
      !timingSafeEqual(token, Buffer.from(secret))
    )
      return ctx.forbidden();
    const { email, password, purpose } = ctx.request.body || {};
    if (
      typeof email !== "string" ||
      !email.includes("@") ||
      typeof password !== "string" ||
      password.length < 12 ||
      Buffer.byteLength(password) > 72 ||
      !["signup", "reset"].includes(purpose)
    )
      return ctx.badRequest();
    const service = strapi.plugin("users-permissions").service("user");
    const existing = await strapi.db
      .query("plugin::users-permissions.user")
      .findOne({ where: { email: { $eqi: email } }, populate: { role: true } });
    let user;
    if (purpose === "signup") {
      if (existing) return ctx.conflict("Already registered");
      const role = await strapi.db
        .query("plugin::users-permissions.role")
        .findOne({ where: { type: "authenticated" } });
      user = await service.add({
        email,
        username: "customer-" + randomUUID(),
        password,
        provider: "local",
        confirmed: true,
        blocked: false,
        role: role.id,
      });
    } else {
      if (
        !existing ||
        existing.blocked ||
        !existing.confirmed ||
        existing.provider !== "local" ||
        existing.role?.type !== "authenticated"
      )
        return ctx.forbidden();
      user = await service.edit(existing.id, {
        password,
        resetPasswordToken: null,
      });
    }
    ctx.set("Cache-Control", "no-store");
    ctx.body = { account: user.documentId };
  },
  async workspace(ctx) {
    const id = ctx.state.user?.id;
    if (!id) return ctx.unauthorized();
    const user = await strapi.db
      .query("plugin::users-permissions.user")
      .findOne({ where: { id }, populate: { role: true } });
    if (!user || user.blocked || !user.confirmed) return ctx.forbidden();
    const role = user.role?.type;
    if (role !== "staff" && role !== "authenticated") return ctx.forbidden();
    const access =
      role === "staff"
        ? await strapi.db.connection
            .withSchema("freight")
            .from("staff_access")
            .where({ account: user.documentId })
            .first("role")
        : null;
    const shipments =
      role === "staff" && (!access || access.role === "pending")
        ? []
        : await strapi.documents("api::shipment.shipment").findMany({
            filters: role === "staff" ? {} : { customer: { id: { $eq: id } } },
            fields: [
              "reference",
              "origin",
              "destination",
              "status",
              "expectedDelivery",
            ],
            sort: ["updatedAt:desc"],
            limit: 50,
          });
    ctx.set("Cache-Control", "private, no-store");
    ctx.body = {
      accountId: user.documentId,
      username: user.username,
      role,
      shipments,
    };
  },
};
