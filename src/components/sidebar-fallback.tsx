import React from "react";
import { Sidebar, SidebarContent, SidebarHeader } from "@/components/ui/sidebar";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pushDebug } from "@/lib/debug-log";

type State = { error: Error | null };

export class SidebarErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    pushDebug({
      level: "error",
      source: "SidebarErrorBoundary",
      message: error.message,
      detail: info.componentStack?.split("\n").slice(0, 3).join(" / "),
    });
  }
  reset = () => this.setState({ error: null });
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Sidebar collapsible="icon" className="border-r-0 bg-sidebar">
        <SidebarHeader className="border-b border-sidebar-border/40 px-3 py-4">
          <div className="flex items-center gap-2 text-sidebar-foreground">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <div className="text-sm font-semibold">সাইডবার লোড ব্যর্থ</div>
          </div>
        </SidebarHeader>
        <SidebarContent className="px-3 py-4 space-y-3">
          <p className="text-xs text-sidebar-foreground/70 leading-relaxed">
            মেনু লোড করতে সমস্যা হয়েছে। পেজ রিফ্রেশ করুন অথবা পুনরায় চেষ্টা করুন।
          </p>
          <div className="rounded-md border border-sidebar-border/50 bg-sidebar-accent/30 p-2 text-[11px] text-sidebar-foreground/60 font-mono break-words">
            {this.state.error.message}
          </div>
          <div className="flex flex-col gap-2">
            <Button size="sm" onClick={this.reset} className="gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" /> পুনরায় চেষ্টা
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
              পেজ রিফ্রেশ
            </Button>
          </div>
        </SidebarContent>
      </Sidebar>
    );
  }
}
