import { closeDb } from "../src/server/db/client";
import { importLegacy } from "./lib/import-legacy";

importLegacy(process.argv[2])
  .then(() => console.info("Legacy import complete. Original file unchanged."))
  .catch(() => {
    console.error("Import failed. Check the backup path and format and use an empty destination.");
    process.exitCode = 1;
  })
  .finally(closeDb);
