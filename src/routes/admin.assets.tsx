import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/assets")({
  component: () => <ModuleStub title="সম্পদ ব্যবস্থাপনা" subtitle="অফিস সম্পদ, যানবাহন ও সরঞ্জাম।"
    features={["সম্পদ রেজিস্ট্রেশন","ডেপ্রিসিয়েশন","রক্ষণাবেক্ষণ","অ্যাসাইন/রিটার্ন","অ্যাসেট অডিট","রিপোর্ট"]} />,
});
