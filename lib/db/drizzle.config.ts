import { defineConfig } from "drizzle-kit";
import path from "path";
import dotenv from "dotenv";


dotenv.config({
  path: path.resolve(__dirname, "../../artifacts/api-server/.env"),
});

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL not found");
}

export default defineConfig({
 schema: "./src/schema/*.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
});