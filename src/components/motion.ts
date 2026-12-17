import type { Transition, Variants } from "framer-motion";

/** Snappy spring for direct manipulation (buttons, pills, cards). */
export const snap: Transition = { type: "spring", stiffness: 460, damping: 34, mass: 0.8 };

/** Softer spring for larger surfaces entering the screen. */
export const glide: Transition = { type: "spring", stiffness: 240, damping: 28, mass: 0.9 };

export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

export const riseIn: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: glide },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } },
};

export const listItem: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: glide },
  exit: { opacity: 0, x: -10, transition: { duration: 0.16 } },
};
