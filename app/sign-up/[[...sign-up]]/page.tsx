import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <Suspense
          fallback={
            <div className="h-80 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          }
        >
          <SignUp
            appearance={{
              elements: {
                formButtonPrimary:
                  "bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium",
                card: "shadow-lg border border-border bg-card",
              },
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}
