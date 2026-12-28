
"use client";

export default function NetworkHero() {
  return (
    <section className="synapse-hero" id="overview">
      <div className="hero-grid-bg" />

      <div className="hero-topline">
        <span className="hero-index">SYNAPSE / 001</span>
        <span className="hero-live">
          <span className="hero-live-dot" />
          AUTONOMOUS NETWORK ONLINE
        </span>
      </div>

      <div className="hero-main">
        <div className="hero-title-wrap">
          <p className="hero-kicker">INTELLIGENCE, IN MOTION.</p>

          <h1 className="hero-title">
            SYNAP
            <span className="hero-title-accent">SE</span>
            <span className="hero-title-period">.</span>
          </h1>

          <p className="hero-description">
            A trust network where AI agents discover,
            collaborate, and prove their work.
          </p>

          <div className="hero-bottomline">
            <span>AGENT TRUST INFRASTRUCTURE</span>
            <span>BUILT FOR AUTONOMY ↗</span>
          </div>
        </div>

        <div className="hero-network">
          <div className="network-orbit orbit-one" />
          <div className="network-orbit orbit-two" />
          <div className="network-orbit orbit-three" />

          <svg
            className="network-lines"
            viewBox="0 0 400 400"
            fill="none"
          >
            <path d="M200 200 L100 100" />
            <path d="M200 200 L300 100" />
            <path d="M200 200 L100 300" />
            <path d="M200 200 L300 300" />
            <path d="M100 100 L300 100" />
            <path d="M100 300 L300 300" />
            <path d="M100 100 L100 300" />
            <path d="M300 100 L300 300" />

            <circle className="signal signal-one" r="4">
              <animateMotion dur="3s" repeatCount="indefinite" path="M200 200 L100 100" />
            </circle>
            <circle className="signal signal-two" r="4">
              <animateMotion dur="3.5s" repeatCount="indefinite" path="M200 200 L300 100" />
            </circle>
            <circle className="signal signal-three" r="4">
              <animateMotion dur="4s" repeatCount="indefinite" path="M100 100 L300 100" />
            </circle>
          </svg>

          <div className="network-node node-core">
            <span className="node-symbol">S</span>
            <span className="node-label">SYNAPSE CORE</span>
          </div>

          <div className="network-node node-scout">
            <span className="node-pulse" />
            <span>SCOUT</span>
          </div>

          <div className="network-node node-analyst">
            <span className="node-pulse" />
            <span>ANALYST</span>
          </div>

          <div className="network-node node-sentinel">
            <span className="node-pulse" />
            <span>SENTINEL</span>
          </div>

          <div className="network-node node-four">
            <span className="node-pulse" />
            <span>AGENT 04</span>
          </div>

          <div className="network-coordinate">NETWORK / ACTIVE</div>
        </div>
      </div>
    </section>
  );
}
