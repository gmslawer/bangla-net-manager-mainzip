import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/sms")({
  component: () => <ModuleStub title="SMS সেবা" subtitle="বাল্ক SMS, টেমপ্লেট ও স্বয়ংক্রিয় নোটিফিকেশন।"
    features={["বাল্ক SMS","টেমপ্লেট ব্যবস্থাপনা","অটো-নোটিফিকেশন","ক্যাম্পেইন","ডেলিভারি রিপোর্ট","SMS ব্যালেন্স"]} />,
});
