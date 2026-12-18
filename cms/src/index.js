module.exports = {
  async bootstrap({ strapi }) {
    const roles = strapi.db.query("plugin::users-permissions.role");
    if (!(await roles.findOne({ where: { type: "staff" } }))) {
      await roles.create({
        data: {
          type: "staff",
          name: "Staff",
          description: "Deltex operations staff",
        },
      });
    }
    const permissions = strapi.db.query("plugin::users-permissions.permission");
    const action = "api::shipment.shipment.workspace";
    for (const type of ["authenticated", "staff"]) {
      const role = await roles.findOne({ where: { type } });
      const grant = { action, role: role.id };
      if (!(await permissions.findOne({ where: grant }))) {
        await permissions.create({ data: grant });
      }
    }
    const store = strapi.store({ type: "plugin", name: "users-permissions" });
    const settings = await store.get({ key: "advanced" });
    await store.set({
      key: "advanced",
      value: { ...settings, allow_register: false },
    });
  },
};
