import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/income")({
  component: () => <ModuleStub title="আয়" subtitle="মাসিক বিল কালেকশন ও অন্যান্য আয়।"
    features={["আয় এন্ট্রি","ক্যাটাগরি","তারিখ ভিত্তিক ফিল্টার","রিসিট প্রিন্ট","ব্যাংক রিকনসিলিয়েশন","রিপোর্ট"]} />,
});
