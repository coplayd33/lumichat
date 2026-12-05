import { createFileRoute } from "@tanstack/react-router";
import { DownloadPage } from "./download";

export const Route = createFileRoute("/downloads")({
  head: () => ({ meta: [{ title: "Downloads — Lumi Chat" }] }),
  component: DownloadPage,
});
