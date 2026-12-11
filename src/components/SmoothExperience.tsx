"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

export default function SmoothExperience({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  // One Lenis instance drives the GSAP ticker for the lifetime of the shared root.
  useEffect(() => {
    if (reduceMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
      anchors: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1,
    });

    const onScroll = () => ScrollTrigger.update();
    const onTick = (time: number) => lenis.raf(time * 1000);

    lenis.on("scroll", onScroll);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    const initialRefresh = gsap.delayedCall(0.15, () => ScrollTrigger.refresh());

    return () => {
      initialRefresh.kill();
      gsap.ticker.remove(onTick);
      lenis.off("scroll", onScroll);
      lenis.destroy();
      // Restore GSAP's normal ticker behavior for dev remounts and reduced-motion changes.
      gsap.ticker.lagSmoothing(500, 33);
    };
  }, [reduceMotion]);

  // GSAP handles section-level reveals; Motion handles individual card entrances and hover.
  // Keeping these targets separate prevents two animation engines writing to the same transform.
  useEffect(() => {
    if (reduceMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-gsap-reveal]").forEach((element) => {
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 22 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.68,
            ease: "power3.out",
            clearProps: "opacity,visibility,transform",
            scrollTrigger: {
              trigger: element,
              start: "top 88%",
              once: true,
              invalidateOnRefresh: true,
            },
          },
        );
      });

      gsap.utils.toArray<HTMLElement>("[data-gsap-stagger]").forEach((container) => {
        const items = container.querySelectorAll<HTMLElement>(":scope > *");
        if (!items.length) return;

        gsap.fromTo(
          items,
          { autoAlpha: 0, y: 14 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.48,
            stagger: 0.065,
            ease: "power2.out",
            clearProps: "opacity,visibility,transform",
            scrollTrigger: {
              trigger: container,
              start: "top 90%",
              once: true,
            },
          },
        );
      });
    });

    const refresh = gsap.delayedCall(0.12, () => ScrollTrigger.refresh());
    return () => {
      refresh.kill();
      context.revert();
    };
  }, [pathname, reduceMotion]);

  return (
    <motion.div
      className="app-motion-shell"
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
