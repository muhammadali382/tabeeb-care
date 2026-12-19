import { closeDb } from "../src/server/db/client";
import { migrate } from "../src/server/db/migrate";
migrate()
  .then(() => console.info("Migrations complete"))
  .finally(closeDb);
