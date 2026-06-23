import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/purchase")({
  component: () => <ModuleStub title="ক্রয় ব্যবস্থাপনা" subtitle="সরঞ্জাম, কেবল ও ডিভাইস ক্রয় রেকর্ড।"
    features={["সাপ্লায়ার তালিকা","পার্চেজ অর্ডার","গুডস রিসিভ","ক্রয় ইনভয়েস","পেমেন্ট ট্র্যাকিং","স্টক আপডেট"]} />,
});
