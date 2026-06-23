import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/network")({
  component: () => <ModuleStub title="নেটওয়ার্ক ডায়াগ্রাম" subtitle="OLT → স্প্লিটার → ONU টপোলজি ভিজ্যুয়াল।"
    features={["লাইভ টপোলজি ম্যাপ","ডিভাইস ক্লিক ইন্সপেক্ট","স্প্লিটার লেভেল ট্র্যাকিং","কেবল রুট প্ল্যানিং","অ্যালার্ম ভিউ","এক্সপোর্ট PNG/PDF"]} />,
});
