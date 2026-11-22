import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Terminal,
  ShieldCheck,
  Search,
  ArrowRight,
  LayoutDashboard,
  FileText,
  Sparkles,
  CheckCircle2,
  Database,
  Layers,
  FileCode,
  Building2,
  HelpCircle,
  Lock,
  ChevronRight,
  FolderKanban,
  Users,
} from "lucide-react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Suspense } from "react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
      {/* Top Navbar */}
      <header className="h-16 border-b border-border flex items-center justify-between px-6 sm:px-12 bg-card/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-base shadow-sm">
            <Terminal className="h-5 w-5" />
          </div>
          <span className="font-bold tracking-tight text-lg text-foreground flex items-center gap-1.5">
            DocuGround <span className="text-primary font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20">AI</span>
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
          <a href="#preview" className="hover:text-foreground transition-colors">Live Demo</a>
          <a href="#how-it-works" className="hover:text-foreground transition-colors">How It Works</a>
          <a href="#why-docuground" className="hover:text-foreground transition-colors">Why DocuGround</a>
          <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          <a href="#faq" className="hover:text-foreground transition-colors">FAQ</a>
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Suspense fallback={<div className="w-20 h-8" />}>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <Button variant="ghost" size="sm">Sign In</Button>
              </SignInButton>
              <SignUpButton mode="modal">
                <Button size="sm" className="font-medium">Get Started Free</Button>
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

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-16 px-6 sm:px-12 text-center max-w-4xl mx-auto flex flex-col items-center">
        {/* Soft Background Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[250px] bg-primary/10 blur-[100px] rounded-full -z-10 pointer-events-none" />

        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary mb-6 border border-primary/20">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Accurate AI for Your Documentation</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground leading-[1.18] max-w-3xl">
          Ask your project docs anything.{" "}
          <span className="text-primary">Get instant answers you can trust.</span>
        </h1>

        <p className="mt-5 text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
          Stop digging through dozens of PDFs, setup guides, and README files. Upload your team&apos;s docs and ask questions in plain English. DocuGround finds the exact answer with direct links to the source.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          <Suspense fallback={<Button size="lg">Loading...</Button>}>
            <Show when="signed-in">
              <Link href="/dashboard" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto font-medium gap-2 shadow-sm">
                  Go to Dashboard <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </Show>
            <Show when="signed-out">
              <SignUpButton mode="modal">
                <Button size="lg" className="w-full sm:w-auto font-medium gap-2 shadow-sm">
                  Try It Free <ArrowRight className="h-4 w-4" />
                </Button>
              </SignUpButton>
              <SignInButton mode="modal">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Sign In
                </Button>
              </SignInButton>
            </Show>
          </Suspense>
        </div>

        <div className="mt-6 flex flex-wrap justify-center items-center gap-4 sm:gap-6 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Links to exact source pages
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Never makes up fake answers
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> 100% private to your team
          </span>
        </div>
      </section>

      {/* Product In Action (Realistic, Simple Example) */}
      <section id="preview" className="px-6 sm:px-12 pb-20 max-w-4xl mx-auto w-full">
        <div className="rounded-xl border border-border bg-card shadow-xl overflow-hidden">
          {/* Mock Window Header */}
          <div className="h-10 border-b border-border bg-muted/40 px-4 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
              <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 font-mono text-[11px] text-muted-foreground">workspace: backend-team</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] text-emerald-600 bg-emerald-50 border-emerald-200">
                ● 8 Docs Ready
              </Badge>
            </div>
          </div>

          {/* Chat Preview Area */}
          <div className="p-5 sm:p-7 space-y-5">
            {/* User Question */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                YOU
              </div>
              <div className="bg-muted/60 rounded-lg p-3 text-sm font-medium text-foreground max-w-xl">
                How do I set up the database and run tests on my local computer?
              </div>
            </div>

            {/* AI Response */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 shadow-sm">
                AI
              </div>
              <div className="space-y-3.5 max-w-2xl">
                <div className="bg-card rounded-lg p-4 text-sm text-foreground border border-border shadow-sm space-y-2.5 leading-relaxed">
                  <p className="font-medium text-foreground">
                    To set up your database and run tests locally, follow these 3 steps:
                  </p>
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-foreground/90">
                    <li>
                      <strong>Install dependencies:</strong> Run <code className="bg-muted px-1.5 py-0.5 rounded text-primary font-mono text-xs">npm install</code>.
                    </li>
                    <li>
                      <strong>Create your tables:</strong> Run <code className="bg-muted px-1.5 py-0.5 rounded text-primary font-mono text-xs">npm run db:migrate</code> to apply the latest database setup.
                    </li>
                    <li>
                      <strong>Run automated tests:</strong> Run <code className="bg-muted px-1.5 py-0.5 rounded text-primary font-mono text-xs">npm test</code> to make sure everything passes.
                    </li>
                  </ol>
                  <p className="text-xs text-muted-foreground border-t border-border pt-2">
                    💡 Tip: Make sure your <code className="font-mono">.env.local</code> file has your local database password filled in.
                  </p>
                </div>

                {/* Source Links (Real Sources) */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Verified in your files:
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-md border border-border bg-muted/30 p-2.5 hover:bg-muted/50 transition-colors">
                      <div className="flex items-center justify-between text-xs font-medium text-foreground">
                        <span className="flex items-center gap-1.5 text-primary">
                          <FileText className="h-3.5 w-3.5" /> README.md
                        </span>
                        <Badge variant="secondary" className="text-[10px] font-mono">Line 18</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1 italic">
                        &quot;Run npm run db:migrate to initialize local tables...&quot;
                      </p>
                    </div>

                    <div className="rounded-md border border-border bg-muted/30 p-2.5 hover:bg-muted/50 transition-colors">
                      <div className="flex items-center justify-between text-xs font-medium text-foreground">
                        <span className="flex items-center gap-1.5 text-primary">
                          <FileCode className="h-3.5 w-3.5" /> docs/onboarding-guide.pdf
                        </span>
                        <Badge variant="secondary" className="text-[10px] font-mono">Page 4</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1 italic">
                        &quot;Testing instructions and required environment variables...&quot;
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why It's Better (Problem vs Solution) */}
      <section id="why-docuground" className="py-16 border-t border-border bg-muted/20">
        <div className="max-w-4xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Why not just use ChatGPT or Ctrl+F?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Here is why regular search and generic chatbots slow teams down.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">Old Way</div>
              <h3 className="font-semibold text-sm text-foreground mb-2">Ctrl + F (Keyword Search)</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                You have to know the exact word. If you search for &quot;login&quot; but the doc author wrote &quot;sign in&quot;, you get zero results and have to read every single page manually.
              </p>
            </div>

            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-5 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-destructive mb-1">Generic AI</div>
              <h3 className="font-semibold text-sm text-foreground mb-2">Makes Things Up</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                When normal AI doesn&apos;t know the answer, it invents commands and settings that sound real. You end up wasting hours debugging code that doesn&apos;t exist.
              </p>
            </div>

            <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 shadow-sm ring-1 ring-primary/20">
              <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">DocuGround AI</div>
              <h3 className="font-semibold text-sm text-foreground mb-2">100% Real Answers</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Every answer comes only from your uploaded files. If the answer isn&apos;t in your docs, it tells you honestly—with direct links to check the real source.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works (3 Steps) */}
      <section id="how-it-works" className="py-16 border-t border-border">
        <div className="max-w-4xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-xl mx-auto mb-12">
            <Badge variant="outline" className="mb-2 text-primary border-primary/20">3 Simple Steps</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              How it works
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Get started in less than two minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex flex-col items-start bg-card border border-border rounded-xl p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-base mb-3 border border-primary/20">
                1
              </div>
              <h3 className="text-sm font-semibold text-foreground mb-1.5">Drop In Your Files</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Upload your project PDFs, README guides, architecture notes, or API documentation into your workspace.
              </p>
            </div>

            <div className="flex flex-col items-start bg-card border border-border rounded-xl p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-base mb-3 border border-primary/20">
                2
              </div>
              <h3 className="text-sm font-semibold text-foreground mb-1.5">Ask in Plain English</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Ask your question just like you were texting a teammate on Slack: &quot;Where is the token stored?&quot; or &quot;How do I run tests?&quot;
              </p>
            </div>

            <div className="flex flex-col items-start bg-card border border-border rounded-xl p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 font-bold text-base mb-3 border border-emerald-500/20">
                3
              </div>
              <h3 className="text-sm font-semibold text-foreground mb-1.5">Get Answers With Exact Links</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Read a short, clear answer with clickable links to the exact paragraph and page in your original file.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features in Simple English */}
      <section id="features" className="py-16 border-t border-border bg-muted/10">
        <div className="max-w-4xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-xl mx-auto mb-12">
            <Badge variant="outline" className="mb-2 text-primary border-primary/20">Simple & Powerful</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Everything your team needs
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Built to make every developer on your team faster and more independent.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-3">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1">Clickable Source Links</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Never wonder if an answer is real. Every claim links straight to the exact page and paragraph in your file.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-3">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1">Zero Hallucinations</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                If the answer isn&apos;t in your files, DocuGround tells you right away instead of guessing or inventing fake steps.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="h-9 w-9 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center mb-3">
                <FolderKanban className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1">Organized Workspaces</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Create separate spaces for Frontend, Backend, or different projects so your files stay clean and organized.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="h-9 w-9 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center mb-3">
                <Users className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1">Simple Team Roles</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Easily control who can upload documents, invite teammates, or just read and search.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="h-9 w-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-3">
                <Search className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1">Smart Search</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Understands developer questions even if you don&apos;t remember the exact keyword used in the file.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="h-9 w-9 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center mb-3">
                <Lock className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1">Completely Private</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your code and internal guides are strictly private to your team. We never use your data to train public AI.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Simple FAQ */}
      <section id="faq" className="py-16 border-t border-border">
        <div className="max-w-3xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Straightforward answers to common questions.
            </p>
          </div>

          <div className="space-y-3.5">
            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h4 className="text-sm font-semibold text-foreground mb-1.5 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                How do I know the answers are accurate?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                DocuGround only answers based on the documents you upload. Beside every answer, it shows you the exact file name and page or line number so you can verify it yourself in one click.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h4 className="text-sm font-semibold text-foreground mb-1.5 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                What file types can I upload?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                You can upload PDF documents, Markdown guides (<code className="font-mono text-[11px]">.md</code>), and plain text files (<code className="font-mono text-[11px]">.txt</code>).
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h4 className="text-sm font-semibold text-foreground mb-1.5 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                What happens if the answer isn&apos;t in my files?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                DocuGround will clearly say &quot;I couldn&apos;t find this in your documents&quot;. It will never invent commands, settings, or fake steps.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <h4 className="text-sm font-semibold text-foreground mb-1.5 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                Is my company documentation safe and private?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                Yes. Your workspace is private to your team. Your data is isolated, protected, and will never be shared or used to train public AI models.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-16 border-t border-border bg-muted/20 text-center px-6 sm:px-12">
        <div className="max-w-2xl mx-auto flex flex-col items-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Stop wasting time hunting for docs
          </h2>
          <p className="mt-3 text-sm text-muted-foreground max-w-lg leading-relaxed">
            Give your team instant answers backed by direct links to your project files.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
            <Suspense fallback={<Button size="lg">Loading...</Button>}>
              <Show when="signed-in">
                <Link href="/dashboard">
                  <Button size="lg" className="font-medium gap-2">
                    Enter Workspace <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </Show>
              <Show when="signed-out">
                <SignUpButton mode="modal">
                  <Button size="lg" className="font-medium gap-2">
                    Get Started Free <ArrowRight className="h-4 w-4" />
                  </Button>
                </SignUpButton>
                <SignInButton mode="modal">
                  <Button variant="outline" size="lg">
                    Sign In
                  </Button>
                </SignInButton>
              </Show>
            </Suspense>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="h-16 border-t border-border flex flex-col sm:flex-row items-center justify-between px-6 sm:px-12 text-xs text-muted-foreground bg-card">
        <div>© 2026 DocuGround AI. All rights reserved.</div>
        <div className="flex items-center gap-6 mt-2 sm:mt-0">
          <Link href="/api/health" className="hover:text-foreground transition-colors">API Status</Link>
          <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          <a href="#faq" className="hover:text-foreground transition-colors">Privacy & Security</a>
        </div>
      </footer>
    </div>
  );
}
