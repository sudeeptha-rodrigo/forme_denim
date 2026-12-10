import React from 'react';
import { MotionConfig } from 'framer-motion';
import Navbar from './Navbar';
import Hero from './Hero';

function scrollToCollections() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('collections')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}

export default function StorefrontShell({ onOpenSearch, onOpenBag, bagCount = 0, belowHero, children }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#0a0b0d] text-ivory selection:bg-denim-600 selection:text-white relative">
        <Navbar onOpenSearch={onOpenSearch} onOpenBag={onOpenBag} bagCount={bagCount} />
        <main>
          <Hero onExploreClick={scrollToCollections} />
          {belowHero}
        </main>
        {children}
      </div>
    </MotionConfig>
  );
}
