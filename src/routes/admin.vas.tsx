import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/vas")({
  component: () => <ModuleStub title="VAS সেবা" subtitle="মূল্য সংযোজিত সেবা যেমন IPTV, OTT, ক্লাউড।"
    features={["IPTV প্যাকেজ","OTT সাবস্ক্রিপশন","স্ট্যাটিক IP সেল","ক্লাউড স্টোরেজ","CCTV সেবা","অ্যাড-অন বিলিং"]} />,
});
