/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export type ToyTone =
  | 'brown'
  | 'tan'
  | 'orange'
  | 'black'
  | 'teal'
  | 'navy'
  | 'copper'
  | 'sand';

interface ToyIconPlateProps {
  tone?: ToyTone;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ToyIconPlateProps['size']>, string> = {
  xs: 'w-5 h-5',
  sm: 'w-6 h-6',
  md: 'w-7 h-7',
  lg: 'w-9 h-9',
};

const TONE_CLASSES: Record<ToyTone, string> = {
  brown: 'toy-brown',
  tan: 'toy-tan',
  orange: 'toy-orange',
  black: 'toy-black',
  teal: 'toy-teal',
  navy: 'toy-navy',
  copper: 'toy-copper',
  sand: 'toy-sand',
};

export function ToyIconPlate({
  tone = 'copper',
  size = 'sm',
  className = '',
  children,
}: ToyIconPlateProps) {
  return (
    <span
      className={`toy-plate ${TONE_CLASSES[tone]} ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}
