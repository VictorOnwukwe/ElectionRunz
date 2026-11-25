import { describe, expect, it } from 'vitest';
import { CameraRig } from './CameraRig';

const settings = {
  fov: 60,
  near: 0.1,
  far: 500,
  position: { x: 0, y: 5.2, z: 27.5 },
  lookAt: { x: 0, y: 1.5, z: 12 },
  follow: {
    distance: 7,
    pitch: 0.42,
    minPitch: 0.12,
    maxPitch: 1.15,
    targetHeight: 1.5,
    followSharpness: 10,
    blendSeconds: 1,
  },
} as const;

describe('CameraRig', () => {
  it('ignores look until following, so the establishing shot cannot be dragged', () => {
    const rig = new CameraRig(settings);
    rig.applyLook(1, 1);
    expect(rig.lookTravel).toBe(0);
    expect(rig.yaw).toBe(0);
  });

  it('look rotates the camera and is measured in radians actually applied', () => {
    const rig = new CameraRig(settings);
    rig.startFollow();
    rig.applyLook(0.3, 0);
    expect(rig.yaw).toBeCloseTo(-0.3); // drag right -> view turns right
    expect(rig.lookTravel).toBeCloseTo(0.3);
    rig.applyLook(-0.2, 0);
    expect(rig.lookTravel).toBeCloseTo(0.5); // direction does not cancel progress
  });

  it('clamps pitch, and dragging against the limit adds no look travel', () => {
    const rig = new CameraRig(settings);
    rig.startFollow();
    rig.applyLook(0, 10);
    expect(rig.pitch).toBe(settings.follow.maxPitch);
    const travelled = rig.lookTravel;
    rig.applyLook(0, 10);
    expect(rig.lookTravel).toBe(travelled);
    rig.applyLook(0, -10);
    expect(rig.pitch).toBe(settings.follow.minPitch);
  });

  it('eases from the establishing shot to the follow view with no jump', () => {
    const rig = new CameraRig(settings);
    rig.startFollow();
    rig.setFollowTarget(0, 1.5, 21);
    rig.update(0);
    expect(rig.camera.position.z).toBeCloseTo(27.5);
    expect(rig.camera.position.y).toBeCloseTo(5.2);
    for (let i = 0; i < 20; i++) rig.update(0.1);
    const expectedZ = 21 + Math.cos(0.42) * 7;
    const expectedY = 1.5 + Math.sin(0.42) * 7;
    expect(rig.camera.position.z).toBeCloseTo(expectedZ, 3);
    expect(rig.camera.position.y).toBeCloseTo(expectedY, 3);
  });

  it('stopFollow restores the establishing shot and clears look', () => {
    const rig = new CameraRig(settings);
    rig.startFollow();
    rig.setFollowTarget(0, 1.5, 21);
    rig.applyLook(1, 0.2);
    for (let i = 0; i < 20; i++) rig.update(0.1);
    rig.stopFollow();
    expect(rig.isFollowing).toBe(false);
    expect(rig.lookTravel).toBe(0);
    expect(rig.yaw).toBe(0);
    expect(rig.camera.position.z).toBeCloseTo(27.5);
    rig.applyLook(1, 0);
    expect(rig.lookTravel).toBe(0);
  });

  it('startFollow clears look travel from any previous run', () => {
    const rig = new CameraRig(settings);
    rig.startFollow();
    rig.applyLook(1, 0);
    rig.startFollow();
    expect(rig.lookTravel).toBe(0);
  });

  it('setPrivacyFraming eases to booth pose and ignores orbit look drag while active', () => {
    const rig = new CameraRig(settings);
    rig.startFollow();
    rig.setFollowTarget(6.8, 1.5, -2.8);
    for (let i = 0; i < 20; i++) rig.update(0.1);

    expect(rig.isPrivacyFraming).toBe(false);

    rig.setPrivacyFraming({ position: { x: 6.8, y: 1.65, z: -1.9 }, lookAt: { x: 6.8, y: 0.95, z: -3.6 } }, 0.5);
    expect(rig.isPrivacyFraming).toBe(true);

    // Look drag is ignored while in privacy framing
    rig.applyLook(1.0, 0.5);
    expect(rig.yaw).toBe(0);

    for (let i = 0; i < 10; i++) rig.update(0.1);

    expect(rig.camera.position.x).toBeCloseTo(6.8, 2);
    expect(rig.camera.position.y).toBeCloseTo(1.65, 2);
    expect(rig.camera.position.z).toBeCloseTo(-1.9, 2);

    // Clearing privacy framing restores follow mode smoothly
    rig.setPrivacyFraming(null, 0.5);
    expect(rig.isPrivacyFraming).toBe(false);

    for (let i = 0; i < 10; i++) rig.update(0.1);
    expect(rig.isFollowing).toBe(true);
  });
});
