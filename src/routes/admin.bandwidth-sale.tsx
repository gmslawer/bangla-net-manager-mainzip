import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/bandwidth-sale")({
  component: () => <ModuleStub title="ব্যান্ডউইথ বিক্রয়" subtitle="রিসেলার ও সাব-ISP কে ব্যান্ডউইথ বিক্রয়।"
    features={["রিসেলার অ্যাকাউন্ট","বিক্রয় চুক্তি","বিলিং সাইকেল","ইনভয়েস","বকেয়া","ব্যবহারের রিপোর্ট"]} />,
});
