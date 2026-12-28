/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

let startedAt = 0;

/** A TV's picture is starting, or getting its sound. Some phones stop the music for that */
export const videoStarting = (): void => {
  startedAt = Date.now();
};

/** Whether the music that just stopped was stopped by that, rather than by whoever's listening */
export const videoJustStarted = (): boolean => Date.now() - startedAt < 3000;
