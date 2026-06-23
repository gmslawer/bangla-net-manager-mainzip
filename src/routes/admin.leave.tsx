import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/leave")({
  component: () => <ModuleStub title="ছুটি ব্যবস্থাপনা" subtitle="ছুটির আবেদন, অনুমোদন ও ব্যালেন্স ট্র্যাকিং।"
    features={["ছুটির আবেদন","অনুমোদন ওয়ার্কফ্লো","ছুটির ব্যালেন্স","ছুটির ক্যালেন্ডার","রিপোর্ট","পলিসি কনফিগ"]} />,
});
