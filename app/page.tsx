import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Terminal, Shield, Cpu, Lock, ArrowRight, LayoutDashboard } from "lucide-react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Navbar */}
      <header className="h-16 border-b border-border flex items-center justify-between px-8 bg-card/60 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-base shadow-sm">
            <Terminal className="h-5 w-5" />
          </div>
          <span className="font-bold tracking-tight text-base text-foreground">
            DocuGround <span className="text-primary font-mono text-sm">AI</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Suspense fallback={<div className="w-20 h-8" />}>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <Button variant="ghost" size="sm">Sign In</Button>
              </SignInButton>
              <SignUpButton mode="modal">
                <Button size="sm">Get Started</Button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link href="/dashboard">
                <Button variant="outline" size="sm" className="gap-2">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Dashboard
                </Button>
              </Link>
              <UserButton />
            </Show>
          </Suspense>
        </div>
      </header>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20 max-w-4xl mx-auto">
        <div className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-6 border border-primary/20">
          Multi-Tenant AI Engineering Knowledge Platform
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
          Ground your engineering intelligence with{" "}
          <span className="text-primary">verifiable citations</span>
        </h1>
        <p className="mt-4 text-base text-muted-foreground max-w-2xl leading-relaxed">
          DocuGround AI provides enterprise-grade tenant isolation, pgvector semantic search, and grounded AI synthesis over your engineering documents, specifications, and architecture decisions.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center gap-4">
          <Suspense fallback={<Button size="lg">Loading...</Button>}>
            <Show when="signed-in">
              <Link href="/dashboard">
                <Button size="lg" className="w-full sm:w-auto font-medium">
                  Go to Dashboard <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </Show>
            <Show when="signed-out">
              <SignUpButton mode="modal">
                <Button size="lg" className="w-full sm:w-auto font-medium">
                  Get Started <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </SignUpButton>
              <SignInButton mode="modal">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Sign In to Workspace
                </Button>
              </SignInButton>
            </Show>
          </Suspense>
        </div>

        {/* Feature Grid */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-6 w-full text-left">
          <div className="rounded-lg border border-border bg-card p-5 shadow-sm">
            <Shield className="h-5 w-5 text-primary mb-2.5" />
            <h3 className="font-semibold text-sm text-foreground">Tenant Isolated</h3>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              PostgreSQL Row Level Security ensures strict isolation across organizations and teams.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card p-5 shadow-sm">
            <Cpu className="h-5 w-5 text-purple-500 mb-2.5" />
            <h3 className="font-semibold text-sm text-foreground">pgvector Search</h3>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              Sub-second semantic search matching queries directly against verified document chunks.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card p-5 shadow-sm">
            <Lock className="h-5 w-5 text-emerald-500 mb-2.5" />
            <h3 className="font-semibold text-sm text-foreground">Granular RBAC</h3>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              Four-tier role hierarchy (Owner, Admin, Member, Viewer) with server-side enforcement.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="h-14 border-t border-border flex items-center justify-between px-8 text-xs text-muted-foreground">
        <div>© 2026 DocuGround AI. Production Platform.</div>
        <div className="flex gap-4">
          <Link href="/api/health" className="hover:underline">API Health</Link>
        </div>
      </footer>
    </div>
  );
}
