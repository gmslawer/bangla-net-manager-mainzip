import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/daily-account")({
  component: () => <ModuleStub title="দৈনিক হিসাব" subtitle="দিন শেষে ক্যাশ ইন/আউট ও ব্যাংক ব্যালেন্স।"
    features={["ক্যাশ বুক","ব্যাংক বুক","ডেইলি ক্লোজিং","ক্যাশ মিলান","ট্রায়াল ব্যালেন্স","রিপোর্ট"]} />,
});
