import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/expense")({
  component: () => <ModuleStub title="ব্যয়" subtitle="অফিস, বেতন, ব্যান্ডউইথ ও অন্যান্য খরচ।"
    features={["ব্যয় এন্ট্রি","ক্যাটাগরি","ভেন্ডর","অ্যাটাচমেন্ট","অনুমোদন","রিপোর্ট"]} />,
});
