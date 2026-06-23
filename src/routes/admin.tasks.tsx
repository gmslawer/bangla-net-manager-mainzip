import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/tasks")({
  component: () => <ModuleStub title="টাস্ক ম্যানেজমেন্ট" subtitle="দৈনিক কাজ, অ্যাসাইনমেন্ট ও অগ্রগতি ট্র্যাকিং।"
    features={["কানবান বোর্ড","অ্যাসাইন ও ডেডলাইন","কমেন্ট ও অ্যাটাচমেন্ট","অগ্রাধিকার","সাব-টাস্ক","রিপোর্ট"]} />,
});
