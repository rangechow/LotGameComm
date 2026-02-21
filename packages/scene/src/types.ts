import { Color } from 'cc';

export interface SceneTransitionOptions {
    /** Enable fade transition. Default: false */
    fade?: boolean;
    /** Fade-out duration in seconds. Default: 0.3 */
    fadeOutDuration?: number;
    /** Fade-in duration in seconds. Default: 0.3 */
    fadeInDuration?: number;
    /** Fade overlay color. Default: black (0, 0, 0) */
    fadeColor?: Color;
}
