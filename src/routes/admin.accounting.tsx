import { createFileRoute } from "@tanstack/react-router";
import { ModuleStub } from "@/components/module-shell";
export const Route = createFileRoute("/admin/accounting")({
  component: () => <ModuleStub title="অ্যাকাউন্টিং" subtitle="পূর্ণাঙ্গ ডাবল-এন্ট্রি অ্যাকাউন্টিং সিস্টেম।"
    features={["চার্ট অফ অ্যাকাউন্টস","জার্নাল এন্ট্রি","লেজার","ট্রায়াল ব্যালেন্স","প্রফিট ও লস","ব্যালেন্স শীট"]} />,
});
