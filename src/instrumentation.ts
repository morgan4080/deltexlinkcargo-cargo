export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (
      process.env.FREIGHT_DATABASE_URL &&
      process.env.NEXT_PHASE !== "phase-production-build"
    ) {
      const { migrateAptamil } = await import("./lib/aptamil-migration");
      await migrateAptamil();
      const { startFx } = await import("./lib/fx-job");
      startFx();
    }
    const { startWorker } = await import("./lib/mail-worker");
    startWorker();
  }
}
