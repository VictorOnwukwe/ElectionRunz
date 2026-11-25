import * as THREE from 'three';

export interface CameraSettings {
  fov: number;
  near: number;
  far: number;
  position: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
  follow: {
    distance: number;
    pitch: number;
    minPitch: number;
    maxPitch: number;
    targetHeight: number;
    followSharpness: number;
    blendSeconds: number;
  };
}

export interface PrivacyFramingPose {
  readonly position: { x: number; y: number; z: number };
  readonly lookAt: { x: number; y: number; z: number };
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * Owns the main camera.
 *
 * - `static` mode holds the establishing shot used before the player has control.
 * - `follow` mode is a third-person orbit camera. Look input rotates it; it
 *   eases in from the establishing shot so control starts without a jump cut.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;

  private readonly settings: CameraSettings;
  private mode: 'static' | 'follow' = 'static';

  private yawAngle = 0;
  private pitchAngle: number;
  private travel = 0;

  private blend = 1;
  private readonly staticPosition = new THREE.Vector3();
  private readonly staticLookAt = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly smoothTarget = new THREE.Vector3();
  private targetInitialised = false;
  private readonly followPosition = new THREE.Vector3();
  private readonly lookPoint = new THREE.Vector3();

  // Privacy-focused framing (used when inside the voting booth)
  private privacyPose: PrivacyFramingPose | null = null;
  private privacyBlend = 1;
  private privacyBlendDuration = 0.6;
  private readonly privacyFromPosition = new THREE.Vector3();
  private readonly privacyFromLookAt = new THREE.Vector3();
  private readonly privacyTargetPosition = new THREE.Vector3();
  private readonly privacyTargetLookAt = new THREE.Vector3();

  constructor(settings: CameraSettings) {
    this.settings = settings;
    this.pitchAngle = settings.follow.pitch;
    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, settings.near, settings.far);
    this.staticPosition.set(settings.position.x, settings.position.y, settings.position.z);
    this.staticLookAt.set(settings.lookAt.x, settings.lookAt.y, settings.lookAt.z);
    this.applyStaticPose();
  }

  get isFollowing(): boolean {
    return this.mode === 'follow';
  }

  get isPrivacyFraming(): boolean {
    return this.privacyPose !== null;
  }

  /**
   * Sets or clears privacy-focused framing for the private voting booth.
   * Smoothly blends the camera from its current view into the booth framing,
   * and blends smoothly back to the third-person follow view when cleared with null.
   */
  setPrivacyFraming(pose: PrivacyFramingPose | null, blendDuration = 0.6): void {
    this.privacyFromPosition.copy(this.camera.position);
    this.privacyFromLookAt.copy(this.lookPoint);
    this.privacyPose = pose;
    this.privacyBlend = 0;
    this.privacyBlendDuration = Math.max(0.001, blendDuration);
    if (pose) {
      this.privacyTargetPosition.set(pose.position.x, pose.position.y, pose.position.z);
      this.privacyTargetLookAt.set(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
    }
  }

  /** Orbit angle. 0 = camera directly behind a player who faces -Z (north). */
  get yaw(): number {
    return this.yawAngle;
  }

  get pitch(): number {
    return this.pitchAngle;
  }

  /**
   * Total camera rotation (radians) applied since the last reset. It counts what
   * the camera really did, so a drag against the pitch limit adds nothing.
   */
  get lookTravel(): number {
    return this.travel;
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Player has control: ease from the establishing shot into the follow view. */
  startFollow(): void {
    this.mode = 'follow';
    this.yawAngle = 0;
    this.pitchAngle = this.settings.follow.pitch;
    this.travel = 0;
    this.blend = 0;
    this.targetInitialised = false;
  }

  /** Back to the establishing shot (Act 1 reset). */
  stopFollow(): void {
    this.mode = 'static';
    this.yawAngle = 0;
    this.pitchAngle = this.settings.follow.pitch;
    this.travel = 0;
    this.blend = 1;
    this.privacyPose = null;
    this.privacyBlend = 1;
    this.targetInitialised = false;
    this.applyStaticPose();
  }

  /** The point the follow camera looks at (the player's head height). Call once per frame. */
  setFollowTarget(x: number, y: number, z: number): void {
    this.target.set(x, y, z);
    if (!this.targetInitialised) {
      this.smoothTarget.copy(this.target);
      this.targetInitialised = true;
    }
  }

  /** Radians from the input layer. Ignored unless the camera is following and not in privacy framing. */
  applyLook(dx: number, dy: number): void {
    if (this.mode !== 'follow' || this.privacyPose !== null) return;
    const { minPitch, maxPitch } = this.settings.follow;

    // Dragging right turns the view right: the camera swings to the player's left.
    const nextYaw = this.yawAngle - dx;
    // Dragging up looks up: the camera drops.
    const nextPitch = clamp(this.pitchAngle + dy, minPitch, maxPitch);

    this.travel += Math.abs(nextYaw - this.yawAngle) + Math.abs(nextPitch - this.pitchAngle);
    this.yawAngle = nextYaw;
    this.pitchAngle = nextPitch;
  }

  update(dt: number): void {
    if (this.mode !== 'follow' || !this.targetInitialised) return;
    const f = this.settings.follow;

    // Follow smoothing on the target only, so look input stays instantly responsive.
    const k = 1 - Math.exp(-f.followSharpness * Math.max(0, dt));
    this.smoothTarget.lerp(this.target, k);

    const cosP = Math.cos(this.pitchAngle);
    this.followPosition.set(
      this.smoothTarget.x + Math.sin(this.yawAngle) * cosP * f.distance,
      this.smoothTarget.y + Math.sin(this.pitchAngle) * f.distance,
      this.smoothTarget.z + Math.cos(this.yawAngle) * cosP * f.distance,
    );

    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / Math.max(0.0001, f.blendSeconds));
    }
    const t = this.blend * this.blend * (3 - 2 * this.blend); // smoothstep

    if (this.privacyPose) {
      if (this.privacyBlend < 1) {
        this.privacyBlend = Math.min(1, this.privacyBlend + dt / this.privacyBlendDuration);
      }
      const pt = this.privacyBlend * this.privacyBlend * (3 - 2 * this.privacyBlend);
      this.camera.position.lerpVectors(this.privacyFromPosition, this.privacyTargetPosition, pt);
      this.lookPoint.lerpVectors(this.privacyFromLookAt, this.privacyTargetLookAt, pt);
      this.camera.lookAt(this.lookPoint);
      return;
    }

    if (this.privacyBlend < 1) {
      // Returning smoothly from privacy framing back to follow camera
      this.privacyBlend = Math.min(1, this.privacyBlend + dt / this.privacyBlendDuration);
      const pt = this.privacyBlend * this.privacyBlend * (3 - 2 * this.privacyBlend);
      this.camera.position.lerpVectors(this.privacyFromPosition, this.followPosition, pt);
      this.lookPoint.lerpVectors(this.privacyFromLookAt, this.smoothTarget, pt);
      this.camera.lookAt(this.lookPoint);
      return;
    }

    this.camera.position.lerpVectors(this.staticPosition, this.followPosition, t);
    this.lookPoint.lerpVectors(this.staticLookAt, this.smoothTarget, t);
    this.camera.lookAt(this.lookPoint);
  }

  private applyStaticPose(): void {
    this.camera.position.copy(this.staticPosition);
    this.camera.lookAt(this.staticLookAt);
  }
}
