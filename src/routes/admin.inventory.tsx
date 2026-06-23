import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/inventory")({
  component: () => <ModuleStub title="ইনভেন্টরি" subtitle="ONU, রাউটার, সুইচ ও কেবল স্টক ব্যবস্থাপনা।"
    features={["স্টক ইন/আউট","সিরিয়াল ট্র্যাকিং","ক্যাটাগরি ম্যানেজমেন্ট","কম স্টক অ্যালার্ট","ওয়্যারহাউস","স্টক রিপোর্ট"]} />,
});
