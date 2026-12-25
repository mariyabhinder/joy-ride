/* Entry for js/ride.bundle.js — exposes window.JoyrideRide */
import { RideScene } from "./scene.js";

window.JoyrideRide = {
  /** Build the 3D ride inside `container`. Returns { start(), stop(), dispose() }. */
  create(container, opts) {
    return new RideScene(container, opts);
  },
};
