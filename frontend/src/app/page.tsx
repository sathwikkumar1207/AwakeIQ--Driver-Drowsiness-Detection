import Link from "next/link";
import {
  Camera,
  BrainCircuit,
  BellRing,
  Activity,
  FileClock,
  SlidersHorizontal,
  ShieldCheck,
} from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen relative overflow-hidden">
      {/* Background Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/15 rounded-full blur-[120px] -z-10 animate-pulse"
      />

      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-4 py-20 md:py-32">
        <h1 className="font-heading text-5xl md:text-7xl font-bold tracking-tight mb-6 mt-8">
          Stay Focused. <span className="text-accent">Stay Safe.</span>
        </h1>
        <p className="max-w-2xl text-lg md:text-xl text-text-muted mb-10 leading-relaxed">
          AwakeIQ is an intelligent fatigue and microsleep shield powered by live webcam eye-tracking.
          Detect drowsiness early and trigger instant alerts before focus slips.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          <Link
            href="/monitor"
            className="inline-flex h-12 items-center justify-center rounded-md bg-accent px-8 text-base font-semibold text-primary shadow-lg transition-all hover:bg-accent/90 hover:scale-105 hover:shadow-[0_0_20px_rgba(20,184,166,0.55)]"
          >
            Start Monitoring
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex h-12 items-center justify-center rounded-md border border-surface-2 bg-transparent px-8 text-base font-medium text-text-primary transition-colors hover:bg-surface-2 hover:text-white"
          >
            Learn More
          </a>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 bg-surface-1/50 border-y border-surface-2">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-text-muted max-w-xl mx-auto">
              Three streamlined steps to keep every drive monitored and alert.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Step 1 */}
            <div className="relative flex flex-col items-center text-center p-6 rounded-2xl bg-surface-1 border border-surface-2/60 group hover:border-accent/40 transition-colors">
              <div className="absolute -top-4 w-8 h-8 rounded-full bg-accent text-primary font-bold flex items-center justify-center">
                1
              </div>
              <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mb-6 text-accent group-hover:scale-110 transition-transform">
                <Camera size={32} aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold mb-2">Allow Camera Access</h3>
              <p className="text-text-muted text-sm leading-relaxed">
                Grant webcam permission directly in your browser. Frames stream over your local WebSocket pipeline.
              </p>
            </div>

            {/* Step 2 */}
            <div className="relative flex flex-col items-center text-center p-6 rounded-2xl bg-surface-1 border border-surface-2/60 group hover:border-accent/40 transition-colors">
              <div className="absolute -top-4 w-8 h-8 rounded-full bg-accent text-primary font-bold flex items-center justify-center">
                2
              </div>
              <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mb-6 text-accent group-hover:scale-110 transition-transform">
                <BrainCircuit size={32} aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold mb-2">AI Tracks Eye Landmarks</h3>
              <p className="text-text-muted text-sm leading-relaxed">
                MediaPipe Face Landmarker measures your Eye Aspect Ratio (EAR) in real time with optional live mesh overlay.
              </p>
            </div>

            {/* Step 3 */}
            <div className="relative flex flex-col items-center text-center p-6 rounded-2xl bg-surface-1 border border-surface-2/60 group hover:border-accent/40 transition-colors">
              <div className="absolute -top-4 w-8 h-8 rounded-full bg-accent text-primary font-bold flex items-center justify-center">
                3
              </div>
              <div className="w-16 h-16 rounded-full bg-danger/10 flex items-center justify-center mb-6 text-danger group-hover:scale-110 transition-transform">
                <BellRing size={32} aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold mb-2">Instant Smart Alerts</h3>
              <p className="text-text-muted text-sm leading-relaxed">
                Sustained eye closure escalates from a visual drowsy warning to full-screen audio and browser alerts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-4">
              Built for Driver Vigilance
            </h2>
            <p className="text-text-muted max-w-xl mx-auto">
              Every control and metric calibrated for real-world fatigue protection.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            <div className="p-6 rounded-2xl bg-surface-1 border border-surface-2 hover:-translate-y-1 hover:border-accent/50 transition-all duration-300">
              <Activity className="text-accent mb-4" size={28} aria-hidden="true" />
              <h3 className="text-lg font-bold mb-2">Low-Latency Pipeline</h3>
              <p className="text-text-muted text-sm">
                Continuous frame streaming over WebSockets to a local FastAPI &amp; MediaPipe inference engine.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface-1 border border-surface-2 hover:-translate-y-1 hover:border-accent/50 transition-all duration-300">
              <BellRing className="text-accent mb-4" size={28} aria-hidden="true" />
              <h3 className="text-lg font-bold mb-2">Multi-Mode Alarms</h3>
              <p className="text-text-muted text-sm">
                Choose between Digital Beep, Car Horn, or spoken Voice Alerts with live volume calibration.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface-1 border border-surface-2 hover:-translate-y-1 hover:border-accent/50 transition-all duration-300">
              <BrainCircuit className="text-accent mb-4" size={28} aria-hidden="true" />
              <h3 className="text-lg font-bold mb-2">Live Eye Mesh Overlay</h3>
              <p className="text-text-muted text-sm">
                Visualize real-time MediaPipe eye landmark contours directly over your mirrored camera feed.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface-1 border border-surface-2 hover:-translate-y-1 hover:border-accent/50 transition-all duration-300">
              <FileClock className="text-accent mb-4" size={28} aria-hidden="true" />
              <h3 className="text-lg font-bold mb-2">Session Telemetry</h3>
              <p className="text-text-muted text-sm">
                Every completed drive records duration, drowsy events, and critical alerts to your Dashboard.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface-1 border border-surface-2 hover:-translate-y-1 hover:border-accent/50 transition-all duration-300">
              <SlidersHorizontal className="text-accent mb-4" size={28} aria-hidden="true" />
              <h3 className="text-lg font-bold mb-2">Calibrated Sensitivity</h3>
              <p className="text-text-muted text-sm">
                Tune EAR thresholds and closure duration presets to match lighting, glasses, and driving conditions.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface-1 border border-surface-2 hover:-translate-y-1 hover:border-accent/50 transition-all duration-300">
              <ShieldCheck className="text-accent mb-4" size={28} aria-hidden="true" />
              <h3 className="text-lg font-bold mb-2">Local-First Privacy</h3>
              <p className="text-text-muted text-sm">
                Video frames are processed in memory on your machine and never stored or uploaded to third parties.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
