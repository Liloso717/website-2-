import { ModelPoseId } from '../types/wardrobe';
import { ModelAngle } from '../utils/modelBaseExtractor';

export interface PoseRigSpec {
  /** Articulated skeletal joint angles in degrees for the front T-pose base. */
  leftShoulderDeg: number;
  leftElbowDeg: number;
  rightShoulderDeg: number;
  rightElbowDeg: number;
  headTiltDeg: number;
  torsoLeanDeg: number;
  leftHipDeg: number;
  leftKneeDeg: number;
  rightHipDeg: number;
  rightKneeDeg: number;
  /** Which forearm layers in front when arms cross the torso. */
  topForearm?: 'left' | 'right';
}

export interface ModelPoseOption {
  id: ModelPoseId;
  name: string;
  eraTag: string;
  subtitle: string;
  /** Turnaround sheet angle used as the base canvas for this pose override. */
  sourceAngle?: ModelAngle;
  /** Articulated 2D limb rig (applied when sourceAngle is front T-pose). */
  rig?: PoseRigSpec;
  /** Subtle static editorial lean for 3/4, back, or Digital Twin poses. */
  editorialTiltDeg?: number;
}

/**
 * Curated library of Y2K editorial lookbook model poses.
 * Selecting any pose preserves the entire equipped outfit, colorway, and accessories.
 */
export const MODEL_POSES: ModelPoseOption[] = [
  {
    id: 'default',
    name: 'Studio Base',
    eraTag: 'Still 360°',
    subtitle: 'Natural 360° straight standing posture',
  },
  {
    id: 'relaxed-stand',
    name: 'VIP Chill',
    eraTag: 'Lookbook',
    subtitle: 'Clean natural standing silhouette',
    sourceAngle: 'front',
    editorialTiltDeg: 1.4,
  },
  {
    id: 'bboy-cross',
    name: '2002 Ice Cross',
    eraTag: 'Y2K Cover',
    subtitle: 'Arms locked across chest, power stance',
    sourceAngle: 'front',
    rig: {
      leftShoulderDeg: -60,
      leftElbowDeg: -116,
      rightShoulderDeg: 60,
      rightElbowDeg: 116,
      headTiltDeg: -3.5,
      torsoLeanDeg: -1.5,
      leftHipDeg: 5.5,
      leftKneeDeg: -2,
      rightHipDeg: -5.5,
      rightKneeDeg: 2,
      topForearm: 'right',
    },
    editorialTiltDeg: -2,
  },
  {
    id: 'hip-pop',
    name: 'Runway Power',
    eraTag: 'Editorial',
    subtitle: 'Hands on hips, contrapposto pop',
    sourceAngle: 'front',
    rig: {
      leftShoulderDeg: -42,
      leftElbowDeg: -96,
      rightShoulderDeg: 42,
      rightElbowDeg: 96,
      headTiltDeg: 3.5,
      torsoLeanDeg: 2.5,
      leftHipDeg: 4.5,
      leftKneeDeg: -3,
      rightHipDeg: -3.5,
      rightKneeDeg: 5,
      topForearm: 'left',
    },
    editorialTiltDeg: 2.5,
  },
  {
    id: 'chain-flex',
    name: 'Chain Check',
    eraTag: 'Bling Era',
    subtitle: 'Right hand chest flex, left hip rest',
    sourceAngle: 'front',
    rig: {
      leftShoulderDeg: -46,
      leftElbowDeg: -90,
      rightShoulderDeg: 56,
      rightElbowDeg: 142,
      headTiltDeg: -4,
      torsoLeanDeg: -2,
      leftHipDeg: 4,
      leftKneeDeg: -1.5,
      rightHipDeg: -4.5,
      rightKneeDeg: 2.5,
      topForearm: 'right',
    },
    editorialTiltDeg: -1.5,
  },
  {
    id: 'shades-adjust',
    name: 'Stunner Flex',
    eraTag: '03 Video',
    subtitle: 'Left hand to shades, relaxed drop',
    sourceAngle: 'front',
    rig: {
      leftShoulderDeg: -34,
      leftElbowDeg: -154,
      rightShoulderDeg: 70,
      rightElbowDeg: 12,
      headTiltDeg: 5,
      torsoLeanDeg: -2.2,
      leftHipDeg: 3.5,
      leftKneeDeg: -2,
      rightHipDeg: -4,
      rightKneeDeg: 2,
      topForearm: 'left',
    },
    editorialTiltDeg: 2,
  },
  {
    id: 'hype-throw',
    name: '2003 Hype',
    eraTag: 'VIP Stage',
    subtitle: 'Double throw-up, wide grounded stance',
    sourceAngle: 'front',
    rig: {
      leftShoulderDeg: -26,
      leftElbowDeg: 76,
      rightShoulderDeg: 26,
      rightElbowDeg: -76,
      headTiltDeg: -2.5,
      torsoLeanDeg: 0,
      leftHipDeg: 6.5,
      leftKneeDeg: -3,
      rightHipDeg: -6.5,
      rightKneeDeg: 3,
      topForearm: 'right',
    },
    editorialTiltDeg: 0,
  },
  {
    id: 'cover-three-quarter',
    name: '3/4 Cover Shoot',
    eraTag: 'Magazine',
    subtitle: 'Sharp 3/4 editorial runway turn',
    sourceAngle: 'three-quarter-right',
    editorialTiltDeg: -2.2,
  },
  {
    id: 'lookback-drip',
    name: 'Back Drip Check',
    eraTag: 'Runway',
    subtitle: 'Rear tailoring & silhouette flex',
    sourceAngle: 'back',
    editorialTiltDeg: 1.5,
  },
];

export function getPoseById(id: ModelPoseId): ModelPoseOption {
  return MODEL_POSES.find((p) => p.id === id) ?? MODEL_POSES[0];
}
