"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

type FadeSectionProps = {
  children: ReactNode;
  className?: string;
};

export default function FadeSection({ children, className = "" }: FadeSectionProps) {
  return (
    <motion.section
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.4 }}
    >
      {children}
    </motion.section>
  );
}