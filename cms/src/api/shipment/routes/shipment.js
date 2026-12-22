module.exports = {
  routes: [
    {
      method: "POST",
      path: "/customer-access",
      handler: "shipment.customerAccess",
      config: { auth: false },
    },
    {
      method: "GET",
      path: "/workspace",
      handler: "shipment.workspace",
      config: { auth: { scope: ["api::shipment.shipment.workspace"] } },
    },
  ],
};
