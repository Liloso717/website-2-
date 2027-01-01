/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { detectSoftwareWebGL, detectWeakGpu } from '../dressup/utils/mobilePerf';

/**
 * Extra graphics detail: richer shading and a few more leaves on the plants.
 * Off on software renderers (Light Mode) and the old weak GPUs, so those stay exactly as light as before.
 * Phones are never counted as weak (see mobilePerf), so an iPhone gets the extra detail.
 */
export function useRichGraphics(): boolean {
  return !detectSoftwareWebGL() && !detectWeakGpu();
}
