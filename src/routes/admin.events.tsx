import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/events")({
  component: () => <ModuleStub title="ইভেন্ট ও ছুটি" subtitle="সরকারি ছুটি, কোম্পানি ইভেন্ট ও ক্যালেন্ডার।"
    features={["জাতীয় ছুটি","কোম্পানি ইভেন্ট","ক্যালেন্ডার ভিউ","নোটিফিকেশন","কাস্টম ইভেন্ট","রিকারিং ইভেন্ট"]} />,
});
