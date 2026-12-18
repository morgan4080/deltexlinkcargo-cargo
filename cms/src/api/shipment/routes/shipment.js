module.exports = {
  routes: [
    {
      method: "GET",
      path: "/workspace",
      handler: "shipment.workspace",
      config: { auth: { scope: ["api::shipment.shipment.workspace"] } },
    },
  ],
};
