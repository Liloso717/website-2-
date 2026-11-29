/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const MODAL_STAGGER_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface ModalStaggerGroupProps {
  children: React.ReactNode;
  className?: string;
  delayChildren?: number;
  staggerChildren?: number;
}

export function ModalStaggerGroup({
  children,
  className,
  delayChildren = 0.03,
  staggerChildren = 0.045,
}: ModalStaggerGroupProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            delayChildren,
            staggerChildren,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ModalStaggerItemProps {
  children: React.ReactNode;
  className?: string;
  /** Optional index for standalone list rows outside a ModalStaggerGroup (delay capped at 6 items) */
  index?: number;
  baseDelay?: number;
  staggerStep?: number;
}

export function ModalStaggerItem({
  children,
  className,
  index,
  baseDelay = 0.02,
  staggerStep = 0.04,
}: ModalStaggerItemProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  if (typeof index === 'number') {
    const cappedDelay = baseDelay + Math.min(index, 6) * staggerStep;
    return (
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{
          duration: 0.28,
          delay: cappedDelay,
          ease: MODAL_STAGGER_EASE,
        }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12, scale: 0.985 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: {
            duration: 0.28,
            ease: MODAL_STAGGER_EASE,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ModalContentRevealProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Wraps the active modal body with fluid spring-eased motion on enter while respecting reduced motion.
 */
export function ModalContentReveal({ children, className }: ModalContentRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: MODAL_STAGGER_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
