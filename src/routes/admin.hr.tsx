import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/hr")({
  component: () => <ModuleStub title="HR ও পে-রোল" subtitle="কর্মচারী, বেতন ও বোনাস ব্যবস্থাপনা।"
    features={["কর্মচারী প্রোফাইল","মাসিক বেতন শীট","বোনাস ও ইনসেন্টিভ","অ্যাটেনডেন্স","পে-স্লিপ PDF","ব্যাংক ট্রান্সফার লিস্ট"]} />,
});
