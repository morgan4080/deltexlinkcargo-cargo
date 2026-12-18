module.exports = {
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
