import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6 text-center">
      <div className="max-w-md w-full space-y-4">
        <div className="text-5xl font-extrabold text-primary font-mono">404</div>
        <h1 className="text-xl font-bold text-foreground">Page Not Found</h1>
        <p className="text-xs text-muted-foreground">
          The requested resource does not exist or has been moved to another location.
        </p>
        <Link href="/dashboard">
          <Button size="sm">Return to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}

